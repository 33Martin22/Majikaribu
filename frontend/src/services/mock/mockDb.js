// A tiny "database" kept in localStorage so mock data survives page refreshes
// and is shared between roles (order as a customer, then log in as the shop
// and see the same order). Replaced by Django in Phase 3.
//
// It also simulates the parts the backend will own: order references,
// price snapshots, status history and the M-Pesa callback.
import { quoteOrder } from '../../utils/pricing';
import { tokenStorage } from '../tokenStorage';
import {
  seedAddresses, seedOrderSpecs, seedProducts, seedRiders, seedSchedules, seedShops, seedUsers,
} from './seed';

const STORAGE_KEY = 'mk_mock_db_v3';
const SETTINGS_KEY = 'mk_mock_settings';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const iso = (date) => new Date(date).toISOString();
const minutesBefore = (date, mins) => new Date(new Date(date).getTime() - mins * 60000);
const randomCode = (length = 10) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  return 'Q' + Array.from({ length: length - 1 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};

export function makeReference(id, date = new Date()) {
  const d = new Date(date);
  const yymm = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
  return `MK-${yymm}-${String(id).padStart(4, '0')}`;
}

export function addressText(a) {
  return [a.building, a.house_no && `House ${a.house_no}`, a.estate].filter(Boolean).join(', ');
}

/** Turn cart-style lines into priced, snapshotted order items. */
export function buildOrderItems(products, lines) {
  return lines.map(({ product_id, quantity, with_bottle }) => {
    const p = products.find((x) => x.id === product_id);
    const water = p.water_price * quantity;
    const bottle = with_bottle ? p.bottle_price * quantity : 0;
    return {
      product_id, name: p.name, size_litres: p.size_litres, quantity, with_bottle,
      water_unit_price: p.water_price, bottle_unit_price: with_bottle ? p.bottle_price : 0,
      line_total: water + bottle,
    };
  });
}

// The happy path, in order. Used to build realistic timelines for seed data.
const FLOW = ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'paid'];

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------
function buildSeed() {
  const now = new Date();
  const db = {
    users: structuredClone(seedUsers),
    shops: structuredClone(seedShops),
    products: structuredClone(seedProducts),
    riders: structuredClone(seedRiders),
    addresses: structuredClone(seedAddresses),
    schedules: structuredClone(seedSchedules),
    orders: [],
    payments: [],
    notifications: [],
  };

  // Oldest first so references increase with time.
  [...seedOrderSpecs].sort((a, b) => b.hoursAgo - a.hoursAgo).forEach((spec, index) => {
    const id = index + 1;
    const placedAt = new Date(now.getTime() - spec.hoursAgo * 3600000);
    const shop = db.shops.find((s) => s.id === (spec.shop_id || 1));
    const address = db.addresses.find((a) => a.id === spec.address_id);
    const customer = db.users.find((u) => u.id === spec.customer_id);
    const items = buildOrderItems(db.products, spec.items.map(([product_id, quantity, with_bottle]) => ({ product_id, quantity, with_bottle })));
    const quote = quoteOrder(shop, items.map((i) => ({ product: db.products.find((p) => p.id === i.product_id), quantity: i.quantity, with_bottle: i.with_bottle })), address);
    const rider = spec.rider_user_id ? db.riders.find((r) => r.user_id === spec.rider_user_id) : null;

    // Build the status timeline up to the target status, a few minutes apart.
    const events = [];
    let at = placedAt;
    const push = (status, note = '') => { events.push({ status, at: iso(at), note }); at = new Date(at.getTime() + 6 * 60000); };
    if (spec.timing === 'pay_now') push('awaiting_payment', 'Waiting for M-Pesa payment');
    if (['rejected', 'cancelled'].includes(spec.status)) {
      push('pending');
      push(spec.status, spec.reason);
    } else if (spec.status === 'failed_delivery') {
      FLOW.slice(0, 5).forEach((s) => push(s));
      push('failed_delivery', spec.reason);
    } else {
      FLOW.slice(0, FLOW.indexOf(spec.status) + 1).forEach((s) => push(s));
    }
    const lastAt = events.at(-1).at;

    let paymentStatus = 'unpaid';
    if (spec.timing === 'pay_now' || spec.status === 'paid') paymentStatus = 'paid';
    if (spec.paymentFailed) paymentStatus = 'failed';

    db.orders.push({
      id,
      reference: makeReference(id, placedAt),
      customer_id: customer.id,
      shop_id: shop.id,
      address_id: address.id,
      address_snapshot: { label: address.label, text: addressText(address), landmark: address.landmark, lat: address.lat, lng: address.lng },
      rider_id: rider?.id ?? null,
      items,
      water_total: quote.water_total,
      bottle_total: quote.bottle_total,
      distance_km: quote.distance_km,
      delivery_fee: quote.delivery_fee,
      total: quote.total,
      status: spec.status,
      payment_status: spec.status === 'rejected' && spec.timing === 'pay_now' ? 'refund_due' : paymentStatus,
      payment_timing: spec.timing,
      mpesa_phone: customer.phone,
      delivery_type: 'asap', scheduled_date: null, time_slot: null,
      notes: spec.notes || '',
      cancel_reason: ['rejected', 'cancelled', 'failed_delivery'].includes(spec.status) ? spec.reason : '',
      schedule_id: spec.schedule_id || null,
      empties_collected: ['delivered', 'paid'].includes(spec.status) ? items.filter((i) => !i.with_bottle).reduce((n, i) => n + i.quantity, 0) : null,
      acknowledged_by_rider: Boolean(rider),
      events,
      created_at: iso(placedAt),
      updated_at: lastAt,
    });

    // Payments that match the order's story.
    const order = db.orders.at(-1);
    if (paymentStatus === 'paid') {
      const paidAt = spec.timing === 'pay_now' ? new Date(placedAt.getTime() + 60000) : new Date(lastAt);
      db.payments.push(makePaymentRow(db, order, { status: 'success', created_at: minutesBefore(paidAt, 1), completed_at: paidAt, initiated_by: spec.timing === 'pay_now' ? customer.id : rider?.user_id }));
    }
    if (spec.paymentFailed) {
      db.payments.push(makePaymentRow(db, order, { status: 'failed', created_at: minutesBefore(lastAt, 1), completed_at: lastAt, initiated_by: rider.user_id, result_desc: 'Request cancelled by user' }));
    }
  });

  // A few notifications for the demo customer.
  const wanjikuActive = db.orders.find((o) => o.customer_id === 1 && o.status === 'out_for_delivery');
  db.notifications.push(
    { id: 1, user_id: 1, type: 'order', title: 'Your water is on the way', message: `Brian is delivering order ${wanjikuActive.reference}.`, order_id: wanjikuActive.id, is_read: false, created_at: iso(minutesBefore(now, 10)) },
    { id: 2, user_id: 1, type: 'order', title: 'Order accepted', message: `Kahawa Pure Water accepted order ${wanjikuActive.reference}.`, order_id: wanjikuActive.id, is_read: false, created_at: iso(minutesBefore(now, 30)) },
    { id: 3, user_id: 1, type: 'payment', title: 'Payment received', message: 'We received your M-Pesa payment. Thank you!', order_id: null, is_read: true, created_at: iso(minutesBefore(now, 60 * 26)) },
    { id: 4, user_id: 2, type: 'order', title: 'New order', message: 'You have new orders waiting for acceptance.', order_id: null, is_read: false, created_at: iso(minutesBefore(now, 12)) },
    { id: 5, user_id: 3, type: 'order', title: 'New delivery assigned', message: 'Otieno assigned you a delivery to Bidii House.', order_id: null, is_read: false, created_at: iso(minutesBefore(now, 50)) },
  );
  return db;
}

function makePaymentRow(db, order, fields) {
  const id = (db.payments.at(-1)?.id || 0) + 1;
  const success = fields.status === 'success';
  return {
    id,
    order_id: order.id,
    method: 'stk_push',
    phone: order.mpesa_phone,
    amount: order.total,
    status: fields.status,
    merchant_request_id: `29115-${34620561 + id}-1`,
    checkout_request_id: `ws_CO_${Date.now()}${id}`,
    mpesa_receipt: success ? randomCode() : null,
    result_code: success ? 0 : fields.status === 'pending' ? null : 1032,
    result_desc: success ? 'The service request is processed successfully.' : fields.result_desc || '',
    submitted_code: null,
    verified_by: null,
    verified_at: null,
    initiated_by: fields.initiated_by ?? null,
    created_at: iso(fields.created_at || new Date()),
    completed_at: fields.completed_at ? iso(fields.completed_at) : null,
    resolve_at: fields.resolve_at || null,
    simulated_outcome: fields.simulated_outcome || null,
  };
}
export { makePaymentRow };

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------
let cache = null;

export function getDb() {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    cache = null;
  }
  if (!cache) {
    cache = buildSeed();
    saveDb();
  }
  return cache;
}

export function saveDb() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
}

export function resetDb() {
  cache = buildSeed();
  saveDb();
}

export function nextId(table) {
  return (getDb()[table] || []).reduce((max, row) => Math.max(max, row.id), 0) + 1;
}

/** Simulate network latency so loading states are visible in demos. */
export function delay(ms = 300) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Throw an error shaped like an Axios error from DRF, so pages handle both the same way. */
export function mockError(status, detail, fieldErrors) {
  const error = new Error(detail);
  error.response = { status, data: fieldErrors ? { detail, ...fieldErrors } : { detail } };
  return error;
}

/** Strip the password before returning a user, like a DRF serializer would. */
export function publicUser(user) {
  if (!user) return null;
  const { password: _password, ...rest } = user;
  return rest;
}

/** The logged-in user, read from the mock token (what Django gets from the JWT). */
export function currentUser() {
  const id = Number(tokenStorage.getAccess()?.split('.')[1]);
  const user = getDb().users.find((u) => u.id === id);
  if (!user) throw mockError(401, 'Authentication credentials were not provided.');
  return user;
}

export function requireRole(...roles) {
  const user = currentUser();
  if (!roles.includes(user.role)) throw mockError(403, 'You do not have permission to perform this action.');
  return user;
}

export function notify(userId, title, message, orderId = null, type = 'order') {
  const db = getDb();
  db.notifications.push({ id: nextId('notifications'), user_id: userId, type, title, message, order_id: orderId, is_read: false, created_at: new Date().toISOString() });
}

// ---------------------------------------------------------------------------
// Demo settings: how the fake Safaricom answers the next STK Push.
// ---------------------------------------------------------------------------
export const STK_OUTCOMES = { success: 'Customer pays', failed: 'Customer cancels', timeout: 'No response (timeout)' };

export function getMockSettings() {
  try {
    return { stkOutcome: 'success', ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return { stkOutcome: 'success' };
  }
}

export function setMockSettings(changes) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...getMockSettings(), ...changes }));
}
