// Orders: create, list, track, and move through the lifecycle.
// The mock version enforces the same rules the Django API will:
// who may do what, and which status can follow which.
import apiClient from './apiClient';
import { pick, unwrap } from './serviceHelpers';
import { addressText, buildOrderItems, currentUser, delay, getDb, makeReference, mockError, nextId, notify, requireRole, saveDb } from './mock/mockDb';
import { initiateStk, processPendingPayments } from './mock/mpesaSimulator';
import { serializeOrder } from './mock/serializers';
import { quoteOrder } from '../utils/pricing';
import { CANCELLABLE_STATUSES } from '../utils/constants';
import { normalizeKenyanPhone } from '../utils/validators';

// Which status may follow which. The backend owns the real version.
const TRANSITIONS = {
  awaiting_payment: ['pending', 'cancelled'],
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing'],
  preparing: ['ready'],
  ready: ['out_for_delivery'],
  out_for_delivery: ['delivered', 'failed_delivery'],
  delivered: ['paid'],
};

function transition(order, to, note = '', actor = null) {
  if (!TRANSITIONS[order.status]?.includes(to)) {
    throw mockError(400, `An order that is "${order.status.replaceAll('_', ' ')}" cannot become "${to.replaceAll('_', ' ')}".`);
  }
  order.status = to;
  order.events.push({ status: to, at: new Date().toISOString(), note, actor });
  order.updated_at = new Date().toISOString();
}

/** Orders the current user is allowed to see (like get_queryset in DRF). */
function scopedOrders(user) {
  const db = getDb();
  if (user.role === 'customer') return db.orders.filter((o) => o.customer_id === user.id);
  if (user.role === 'shop_owner') {
    const shop = db.shops.find((s) => s.owner_id === user.id);
    return db.orders.filter((o) => o.shop_id === shop?.id && o.status !== 'awaiting_payment');
  }
  if (user.role === 'rider') {
    const rider = db.riders.find((r) => r.user_id === user.id);
    return db.orders.filter((o) => o.rider_id === rider?.id);
  }
  return db.orders;
}

function findScoped(id) {
  processPendingPayments();
  const user = currentUser();
  const order = scopedOrders(user).find((o) => o.id === Number(id));
  if (!order) throw mockError(404, 'Order not found.');
  return { order, user, db: getDb() };
}

function ownShopOrder(id) {
  requireRole('shop_owner');
  return findScoped(id);
}

function assignedRiderOrder(id) {
  requireRole('rider');
  return findScoped(id); // scoping already limits riders to their own deliveries
}

const done = (order) => { saveDb(); return serializeOrder(order); };

/** A customer is "new" until they have at least one completed, paid order. */
export function customerHasPaidOrder(db, customerId) {
  return db.orders.some((o) => o.customer_id === customerId && o.status === 'paid');
}

const mock = {
  async list({ status, search, ordering = '-created_at' } = {}) {
    await delay();
    processPendingPayments();
    let rows = scopedOrders(currentUser());
    if (status) {
      const wanted = status.split(',');
      rows = rows.filter((o) => wanted.includes(o.status));
    }
    let results = rows.map(serializeOrder);
    if (search) {
      const q = search.toLowerCase();
      results = results.filter((o) => o.reference.toLowerCase().includes(q) || o.customer.name.toLowerCase().includes(q) || o.address_snapshot.text.toLowerCase().includes(q));
    }
    const desc = ordering.startsWith('-');
    const key = ordering.replace('-', '');
    results.sort((a, b) => (a[key] > b[key] ? 1 : -1) * (desc ? -1 : 1));
    return results;
  },

  async get(id) {
    await delay(150);
    return serializeOrder(findScoped(id).order);
  },

  /** Price check before placing an order (the API will offer the same). */
  async quote({ shop_id, address_id, items }) {
    await delay(100);
    const db = getDb();
    const user = currentUser();
    const shop = db.shops.find((s) => s.id === shop_id);
    const address = db.addresses.find((a) => a.id === address_id && a.customer_id === user.id);
    const lines = items.map((i) => ({ ...i, product: db.products.find((p) => p.id === i.product_id) }));
    return quoteOrder(shop, lines, address);
  },

  /** Can this customer choose Pay on delivery yet? */
  async paymentOptions() {
    await delay(100);
    const user = requireRole('customer');
    const unlocked = customerHasPaidOrder(getDb(), user.id);
    const unpaid = getDb().orders.find((o) => o.customer_id === user.id && o.status === 'delivered' && o.payment_status !== 'paid');
    return { pay_on_delivery_allowed: unlocked, unpaid_order: unpaid ? { id: unpaid.id, reference: unpaid.reference } : null };
  },

  async create(payload) {
    await delay(500);
    const user = requireRole('customer');
    const db = getDb();
    const shop = db.shops.find((s) => s.id === payload.shop_id && s.verification_status === 'verified');
    if (!shop) throw mockError(400, 'This shop is not available.');
    const address = db.addresses.find((a) => a.id === payload.address_id && a.customer_id === user.id);
    if (!address) throw mockError(400, 'Choose a delivery address.', { address_id: ['Choose a delivery address.'] });
    if (!payload.items?.length) throw mockError(400, 'Your cart is empty.');
    const unpaid = db.orders.find((o) => o.customer_id === user.id && o.status === 'delivered' && o.payment_status !== 'paid');
    if (unpaid) throw mockError(400, `Please pay for order ${unpaid.reference} before placing a new one.`);
    for (const item of payload.items) {
      const product = db.products.find((p) => p.id === item.product_id && p.shop_id === shop.id);
      if (!product?.is_available) throw mockError(400, `${product?.name || 'A product'} is no longer available.`);
      if (item.quantity < 1 || item.quantity > 20) throw mockError(400, 'Quantity must be between 1 and 20.');
    }
    const timing = customerHasPaidOrder(db, user.id) ? payload.payment_timing : 'pay_now';
    const phone = normalizeKenyanPhone(payload.mpesa_phone);
    if (!phone) throw mockError(400, 'Enter a valid M-Pesa number.', { mpesa_phone: ['Enter a valid M-Pesa number.'] });

    const items = buildOrderItems(db.products, payload.items);
    const quote = quoteOrder(shop, payload.items.map((i) => ({ ...i, product: db.products.find((p) => p.id === i.product_id) })), address);
    if (quote.in_range === false) throw mockError(400, `${shop.name} does not deliver that far (${quote.distance_km} km).`);

    const id = nextId('orders');
    const now = new Date().toISOString();
    const order = {
      id, reference: makeReference(id), customer_id: user.id, shop_id: shop.id, address_id: address.id,
      address_snapshot: { label: address.label, text: addressText(address), landmark: address.landmark, lat: address.lat, lng: address.lng },
      rider_id: null, items,
      water_total: quote.water_total, bottle_total: quote.bottle_total, distance_km: quote.distance_km,
      delivery_fee: quote.delivery_fee, total: quote.total,
      status: timing === 'pay_now' ? 'awaiting_payment' : 'pending',
      payment_status: 'unpaid', payment_timing: timing, mpesa_phone: phone,
      delivery_type: payload.delivery_type || 'asap', scheduled_date: payload.scheduled_date || null, time_slot: payload.time_slot || null,
      notes: payload.notes || '', cancel_reason: '', schedule_id: null, empties_collected: null, acknowledged_by_rider: false,
      events: [{ status: timing === 'pay_now' ? 'awaiting_payment' : 'pending', at: now, note: timing === 'pay_now' ? 'Waiting for M-Pesa payment' : 'Order placed' }],
      created_at: now, updated_at: now,
    };
    db.orders.push(order);
    if (timing === 'pay_now') {
      initiateStk(order, user.id);
    } else {
      notify(shop.owner_id, 'New order', `${user.first_name} ordered ${items.map((i) => `${i.quantity} × ${i.size_litres} L`).join(', ')}.`, order.id);
    }
    return done(order);
  },

  async cancel(id, reason = 'Cancelled by customer') {
    await delay();
    requireRole('customer');
    const { order } = findScoped(id);
    if (!CANCELLABLE_STATUSES.includes(order.status)) throw mockError(400, 'This order can no longer be cancelled. Please call the shop.');
    if (order.payment_status === 'paid') order.payment_status = 'refund_due';
    order.cancel_reason = reason;
    transition(order, 'cancelled', reason, 'customer');
    return done(order);
  },

  // ---- Shop owner actions ----
  async accept(id) {
    await delay();
    const { order } = ownShopOrder(id);
    transition(order, 'accepted', '', 'shop');
    notify(order.customer_id, 'Order accepted', `The shop accepted order ${order.reference} and is preparing it.`, order.id);
    return done(order);
  },
  async reject(id, reason) {
    await delay();
    if (!reason?.trim()) throw mockError(400, 'Give the customer a reason.');
    const { order } = ownShopOrder(id);
    transition(order, 'rejected', reason, 'shop');
    order.cancel_reason = reason;
    if (order.payment_status === 'paid') order.payment_status = 'refund_due';
    notify(order.customer_id, 'Order rejected', `Order ${order.reference} was rejected: ${reason}`, order.id);
    return done(order);
  },
  async prepare(id) {
    await delay();
    const { order } = ownShopOrder(id);
    transition(order, 'preparing', '', 'shop');
    return done(order);
  },
  async markReady(id) {
    await delay();
    const { order } = ownShopOrder(id);
    if (!order.rider_id) throw mockError(400, 'Assign a rider before marking the order ready.');
    transition(order, 'ready', '', 'shop');
    return done(order);
  },
  async assignRider(id, riderId) {
    await delay();
    const { order, user, db } = ownShopOrder(id);
    const shop = db.shops.find((s) => s.owner_id === user.id);
    const rider = db.riders.find((r) => r.id === Number(riderId) && r.shop_id === shop.id && r.is_active);
    if (!rider) throw mockError(400, 'Choose an active rider from your shop.');
    if (!['accepted', 'preparing', 'ready'].includes(order.status)) throw mockError(400, 'Riders can only be assigned before pickup.');
    const riderUser = db.users.find((u) => u.id === rider.user_id);
    order.rider_id = rider.id;
    order.acknowledged_by_rider = false;
    order.events.push({ status: order.status, at: new Date().toISOString(), note: `Rider assigned: ${riderUser.first_name}`, actor: 'shop' });
    order.updated_at = new Date().toISOString();
    notify(rider.user_id, 'New delivery assigned', `Order ${order.reference} to ${order.address_snapshot.text}.`, order.id);
    return done(order);
  },

  // ---- Rider actions ----
  async acknowledge(id) {
    await delay();
    const { order } = assignedRiderOrder(id);
    order.acknowledged_by_rider = true;
    order.updated_at = new Date().toISOString();
    return done(order);
  },
  async pickUp(id) {
    await delay();
    const { order } = assignedRiderOrder(id);
    order.acknowledged_by_rider = true;
    transition(order, 'out_for_delivery', '', 'rider');
    notify(order.customer_id, 'Your water is on the way', `Your rider is bringing order ${order.reference}.`, order.id);
    return done(order);
  },
  /** Rider confirms delivery. Pay-on-delivery orders get an STK Push right away. */
  async confirmDelivery(id, { empties_collected = 0 } = {}) {
    await delay(500);
    const { order, user } = assignedRiderOrder(id);
    transition(order, 'delivered', `Delivered. Empties collected: ${empties_collected}`, 'rider');
    order.empties_collected = Number(empties_collected);
    if (order.payment_status === 'paid') {
      transition(order, 'paid', 'Already paid before delivery.', 'system');
    } else {
      initiateStk(order, user.id);
    }
    return done(order);
  },
  async failDelivery(id, reason) {
    await delay();
    if (!reason?.trim()) throw mockError(400, 'Say why the delivery failed.');
    const { order } = assignedRiderOrder(id);
    transition(order, 'failed_delivery', reason, 'rider');
    order.cancel_reason = reason;
    if (order.payment_status === 'paid') order.payment_status = 'refund_due';
    notify(order.customer_id, 'Delivery failed', `We couldn't deliver ${order.reference}: ${reason}`, order.id);
    return done(order);
  },
};

const real = {
  list: async (params = {}) => unwrap((await apiClient.get('/orders/', { params })).data),
  get: async (id) => (await apiClient.get(`/orders/${id}/`)).data,
  quote: async (payload) => (await apiClient.post('/orders/quote/', payload)).data,
  paymentOptions: async () => (await apiClient.get('/orders/payment-options/')).data,
  create: async (payload) => (await apiClient.post('/orders/', payload)).data,
  cancel: async (id, reason) => (await apiClient.post(`/orders/${id}/cancel/`, { reason })).data,
  accept: async (id) => (await apiClient.post(`/orders/${id}/accept/`)).data,
  reject: async (id, reason) => (await apiClient.post(`/orders/${id}/reject/`, { reason })).data,
  prepare: async (id) => (await apiClient.post(`/orders/${id}/prepare/`)).data,
  markReady: async (id) => (await apiClient.post(`/orders/${id}/ready/`)).data,
  assignRider: async (id, riderId) => (await apiClient.post(`/orders/${id}/assign-rider/`, { rider_id: riderId })).data,
  acknowledge: async (id) => (await apiClient.post(`/orders/${id}/acknowledge/`)).data,
  pickUp: async (id) => (await apiClient.post(`/orders/${id}/pick-up/`)).data,
  confirmDelivery: async (id, body) => (await apiClient.post(`/orders/${id}/confirm-delivery/`, body)).data,
  failDelivery: async (id, reason) => (await apiClient.post(`/orders/${id}/fail-delivery/`, { reason })).data,
};

export const orderService = pick(mock, real);
