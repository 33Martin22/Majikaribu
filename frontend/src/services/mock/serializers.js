// Shape mock rows like the Django serializers will, so pages get the same
// JSON in mock and real mode (nested shop, customer, rider, payments).
import { getDb } from './mockDb';

const fullName = (u) => (u ? `${u.first_name} ${u.last_name}` : '');

export function serializeShop(shop, { forOwner = false } = {}) {
  const db = getDb();
  const products = db.products.filter((p) => p.shop_id === shop.id);
  const { documents, rejection_reason, ...rest } = shop;
  return {
    ...rest,
    sizes: products.filter((p) => p.is_available).map((p) => p.size_litres),
    starting_price: products.length ? Math.min(...products.map((p) => p.water_price)) : null,
    ...(forOwner ? { documents, rejection_reason } : {}),
  };
}

export function serializeRider(rider) {
  if (!rider) return null;
  const user = getDb().users.find((u) => u.id === rider.user_id);
  const active = getDb().orders.filter((o) => o.rider_id === rider.id && ['ready', 'out_for_delivery'].includes(o.status)).length;
  return {
    ...rider,
    name: fullName(user), first_name: user.first_name, phone: user.phone, email: user.email,
    active_deliveries: active,
  };
}

export function serializePayment(p) {
  const { resolve_at: _r, simulated_outcome: _s, ...rest } = p;
  return rest;
}

export function serializeOrder(order) {
  const db = getDb();
  const shop = db.shops.find((s) => s.id === order.shop_id);
  const customer = db.users.find((u) => u.id === order.customer_id);
  const rider = db.riders.find((r) => r.id === order.rider_id);
  const payments = db.payments.filter((p) => p.order_id === order.id).map(serializePayment);
  return {
    ...order,
    shop: { id: shop.id, name: shop.name, phone: shop.phone, till_number: shop.till_number, estate: shop.estate, lat: shop.lat, lng: shop.lng, address: shop.address },
    customer: { id: customer.id, name: fullName(customer), phone: customer.phone },
    rider: serializeRider(rider),
    payments: payments.sort((a, b) => b.id - a.id),
    stk_attempts: payments.filter((p) => p.method === 'stk_push').length,
  };
}
