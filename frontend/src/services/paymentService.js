// Payments: M-Pesa STK Push attempts and manual till payments.
// Rules (Phase 0, 8a):
// - Only Safaricom's callback, or the SHOP OWNER confirming a till code,
//   can mark a payment successful. Riders and customers never can.
// - After a failed/timed-out prompt, the prompt can be resent up to
//   MAX_STK_ATTEMPTS times, and the customer can pay to the shop's till instead.
import apiClient from './apiClient';
import { pick, unwrap } from './serviceHelpers';
import { currentUser, delay, getDb, makePaymentRow, mockError, notify, requireRole, saveDb } from './mock/mockDb';
import { initiateStk, markOrderPaid, processPendingPayments } from './mock/mpesaSimulator';
import { serializeOrder, serializePayment } from './mock/serializers';
import { MAX_STK_ATTEMPTS } from '../utils/constants';

export const MPESA_CODE_PATTERN = /^[A-Z0-9]{10}$/;

function orderFor(user, orderId) {
  const db = getDb();
  const order = db.orders.find((o) => o.id === Number(orderId));
  const rider = db.riders.find((r) => r.user_id === user.id);
  const allowed = order && ((user.role === 'customer' && order.customer_id === user.id) || (user.role === 'rider' && order.rider_id === rider?.id));
  if (!allowed) throw mockError(404, 'Order not found.');
  return order;
}

const mock = {
  async list() {
    await delay();
    processPendingPayments();
    const user = currentUser();
    const db = getDb();
    let orders = [];
    if (user.role === 'customer') orders = db.orders.filter((o) => o.customer_id === user.id);
    if (user.role === 'shop_owner') {
      const shop = db.shops.find((s) => s.owner_id === user.id);
      orders = db.orders.filter((o) => o.shop_id === shop?.id);
    }
    const byId = Object.fromEntries(orders.map((o) => [o.id, o]));
    return db.payments
      .filter((p) => byId[p.order_id])
      .map((p) => ({ ...serializePayment(p), order_reference: byId[p.order_id].reference, shop_name: db.shops.find((s) => s.id === byId[p.order_id].shop_id).name }))
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  },

  /** Send a new M-Pesa prompt after a failed or timed-out one. */
  async retryStk(orderId) {
    await delay(400);
    processPendingPayments();
    const user = currentUser();
    const order = orderFor(user, orderId);
    const db = getDb();
    if (order.payment_status === 'paid') throw mockError(400, 'This order is already paid.');
    if (order.payment_status === 'pending' || order.payment_status === 'pending_verification') throw mockError(400, 'A payment is already in progress.');
    if (!['delivered', 'awaiting_payment'].includes(order.status)) throw mockError(400, 'Payment can only be requested after delivery.');
    const attempts = db.payments.filter((p) => p.order_id === order.id && p.method === 'stk_push').length;
    if (attempts >= MAX_STK_ATTEMPTS && order.status === 'delivered') throw mockError(400, `The M-Pesa prompt was tried ${MAX_STK_ATTEMPTS} times. Please pay to the shop's till number.`);
    initiateStk(order, user.id);
    saveDb();
    return serializeOrder(order);
  },

  /** Customer reports a manual payment to the shop's till. The shop must confirm it. */
  async submitManualCode(orderId, code) {
    await delay(400);
    const user = requireRole('customer');
    const order = orderFor(user, orderId);
    const clean = String(code || '').trim().toUpperCase();
    if (!MPESA_CODE_PATTERN.test(clean)) throw mockError(400, 'An M-Pesa code has 10 letters and numbers, e.g. QKT7Y2M4PL.', { code: ['Invalid M-Pesa code.'] });
    if (order.status !== 'delivered' || order.payment_status !== 'failed') throw mockError(400, 'Manual payment is only for delivered orders whose M-Pesa prompt failed.');
    const db = getDb();
    if (db.payments.some((p) => p.submitted_code === clean || p.mpesa_receipt === clean)) throw mockError(400, 'This M-Pesa code has already been used.');
    const payment = makePaymentRow(db, order, { status: 'pending_verification', initiated_by: user.id });
    payment.method = 'manual_till';
    payment.submitted_code = clean;
    payment.phone = order.mpesa_phone;
    db.payments.push(payment);
    order.payment_status = 'pending_verification';
    order.updated_at = new Date().toISOString();
    const shop = db.shops.find((s) => s.id === order.shop_id);
    notify(shop.owner_id, 'Check a till payment', `Customer says they paid ${order.reference} with code ${clean}. Confirm it on your till statement.`, order.id, 'payment');
    saveDb();
    return serializeOrder(order);
  },

  /** Shop owner confirms or rejects a manual till code after checking their M-Pesa statement. */
  async verifyManual(paymentId, approve) {
    await delay(400);
    const user = requireRole('shop_owner');
    const db = getDb();
    const payment = db.payments.find((p) => p.id === Number(paymentId));
    const order = payment && db.orders.find((o) => o.id === payment.order_id);
    const shop = db.shops.find((s) => s.owner_id === user.id);
    if (!order || order.shop_id !== shop?.id) throw mockError(404, 'Payment not found.');
    if (payment.status !== 'pending_verification') throw mockError(400, 'This payment was already checked.');
    payment.verified_by = user.id;
    payment.verified_at = new Date().toISOString();
    payment.completed_at = payment.verified_at;
    if (approve) {
      payment.status = 'success';
      payment.mpesa_receipt = payment.submitted_code;
      payment.result_desc = 'Confirmed by shop on till statement.';
      markOrderPaid(order, `Till payment ${payment.submitted_code} confirmed by the shop.`);
      notify(order.customer_id, 'Payment confirmed', `${shop.name} confirmed your till payment for ${order.reference}.`, order.id, 'payment');
    } else {
      payment.status = 'rejected';
      payment.result_desc = 'Shop could not find this code on its till statement.';
      order.payment_status = 'failed';
      notify(order.customer_id, 'Till payment not found', `${shop.name} could not find code ${payment.submitted_code}. Check the code or pay again.`, order.id, 'payment');
    }
    saveDb();
    return serializeOrder(order);
  },
};

const real = {
  list: async (params) => unwrap((await apiClient.get('/payments/', { params })).data),
  retryStk: async (orderId) => (await apiClient.post(`/orders/${orderId}/payments/retry/`)).data,
  submitManualCode: async (orderId, code) => (await apiClient.post(`/orders/${orderId}/payments/manual/`, { code })).data,
  verifyManual: async (paymentId, approve) => (await apiClient.post(`/payments/${paymentId}/verify/`, { approve })).data,
};

export const paymentService = pick(mock, real);
