// Pretends to be Safaricom's Daraja API in mock mode.
//
// Real flow (Phase 2): Django calls STK Push -> Safaricom shows a PIN prompt
// on the customer's phone -> Safaricom POSTs the result to our callback URL ->
// Django updates Payment and Order.
//
// Mock flow: initiateStk() records a "pending" payment that will resolve a few
// seconds later. Every mock read calls processPendingPayments(), which plays
// the role of the callback arriving. The outcome (pay / cancel / timeout) is
// chosen in the demo ribbon so failures can be shown on purpose.
import { getDb, getMockSettings, makePaymentRow, notify, saveDb } from './mockDb';

const PROMPT_SECONDS = 6;

export function initiateStk(order, initiatedBy) {
  const db = getDb();
  const payment = makePaymentRow(db, order, {
    status: 'pending',
    initiated_by: initiatedBy,
    resolve_at: Date.now() + PROMPT_SECONDS * 1000,
    simulated_outcome: getMockSettings().stkOutcome,
  });
  db.payments.push(payment);
  order.payment_status = 'pending';
  order.updated_at = new Date().toISOString();
  return payment;
}

function addEvent(order, status, note) {
  order.events.push({ status, at: new Date().toISOString(), note });
  order.status = status;
}

/** Apply a successful payment to its order (shared with manual till confirmation). */
export function markOrderPaid(order, note) {
  order.payment_status = 'paid';
  if (order.status === 'awaiting_payment') {
    addEvent(order, 'pending', note || 'Payment received. Order sent to the shop.');
    const db = getDb();
    const shop = db.shops.find((s) => s.id === order.shop_id);
    notify(shop.owner_id, 'New order', `Order ${order.reference} is paid and waiting for you to accept it.`, order.id);
  } else if (order.status === 'delivered') {
    addEvent(order, 'paid', note || 'Payment confirmed by M-Pesa.');
  }
  order.updated_at = new Date().toISOString();
}

export function processPendingPayments() {
  const db = getDb();
  let changed = false;
  db.payments
    .filter((p) => p.status === 'pending' && p.resolve_at && p.resolve_at <= Date.now())
    .forEach((payment) => {
      const order = db.orders.find((o) => o.id === payment.order_id);
      payment.completed_at = new Date().toISOString();
      payment.resolve_at = null;
      changed = true;
      if (payment.simulated_outcome === 'success') {
        payment.status = 'success';
        payment.result_code = 0;
        payment.result_desc = 'The service request is processed successfully.';
        payment.mpesa_receipt = 'Q' + Math.random().toString(36).slice(2, 11).toUpperCase();
        markOrderPaid(order);
        notify(order.customer_id, 'Payment received', `Ksh ${payment.amount} paid for order ${order.reference}. Receipt ${payment.mpesa_receipt}.`, order.id, 'payment');
      } else {
        const timedOut = payment.simulated_outcome === 'timeout';
        payment.status = timedOut ? 'timeout' : 'failed';
        payment.result_code = timedOut ? 1037 : 1032;
        payment.result_desc = timedOut ? 'No response from the user (timed out).' : 'Request cancelled by user.';
        order.payment_status = 'failed';
        order.updated_at = new Date().toISOString();
        notify(order.customer_id, 'Payment not completed', `The M-Pesa request for ${order.reference} was not completed. You can try again or pay to the shop's till.`, order.id, 'payment');
      }
    });
  if (changed) saveDb();
}
