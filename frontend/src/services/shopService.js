// Shops and products: public discovery for customers, plus "my shop"
// management for shop owners.
import apiClient from './apiClient';
import { pick, unwrap } from './serviceHelpers';
import { delay, getDb, mockError, nextId, requireRole, saveDb } from './mock/mockDb';
import { processPendingPayments } from './mock/mpesaSimulator';
import { serializeRider, serializeShop } from './mock/serializers';
import { SANDBOX_PASSWORD } from './mock/seed';
import { normalizeKenyanPhone } from '../utils/validators';
import { toLocalISODate } from '../utils/formatters';

const isVerified = (s) => s.verification_status === 'verified';

const SHOP_FIELDS = ['name', 'description', 'estate', 'address', 'phone', 'opening_time', 'closing_time', 'delivery_base_fee', 'delivery_base_km', 'delivery_fee_per_km', 'delivery_radius_km', 'till_number', 'lat', 'lng'];
const NUMBER_FIELDS = ['delivery_base_fee', 'delivery_base_km', 'delivery_fee_per_km', 'delivery_radius_km', 'lat', 'lng'];

function pickShopFields(data) {
  const out = {};
  SHOP_FIELDS.forEach((k) => {
    if (k in data) out[k] = NUMBER_FIELDS.includes(k) ? Number(data[k]) : data[k];
  });
  if (out.phone) out.phone = normalizeKenyanPhone(out.phone) || out.phone;
  return out;
}

function myShop(user) {
  const shop = getDb().shops.find((s) => s.owner_id === user.id);
  if (!shop) throw mockError(404, 'You have not created a shop yet.');
  return shop;
}

const mock = {
  // ---- Public ----
  async list({ search = '', estate = '', size = '' } = {}) {
    await delay();
    const q = search.trim().toLowerCase();
    return getDb().shops
      .filter(isVerified) // customers only ever see verified shops
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.estate.toLowerCase().includes(q))
      .filter((s) => !estate || s.estate === estate)
      .map((s) => serializeShop(s))
      .filter((s) => !size || s.sizes.includes(Number(size)));
  },
  async get(id) {
    await delay(200);
    const shop = getDb().shops.find((s) => s.id === Number(id) && isVerified(s));
    if (!shop) throw mockError(404, 'Shop not found.');
    return serializeShop(shop);
  },
  async products(shopId) {
    await delay(200);
    return getDb().products.filter((p) => p.shop_id === Number(shopId)).sort((a, b) => a.size_litres - b.size_litres);
  },
  async product(shopId, productId) {
    await delay(150);
    const p = getDb().products.find((x) => x.id === Number(productId) && x.shop_id === Number(shopId));
    if (!p) throw mockError(404, 'Product not found.');
    return p;
  },

  // ---- Shop owner: my shop ----
  async getMine() {
    await delay(200);
    return serializeShop(myShop(requireRole('shop_owner')), { forOwner: true });
  },
  /** First-time setup for a newly registered shop owner. Starts as "pending" verification. */
  async createMine(data) {
    await delay(500);
    const user = requireRole('shop_owner');
    const db = getDb();
    if (db.shops.some((s) => s.owner_id === user.id)) throw mockError(400, 'You already have a shop.');
    const shop = {
      id: nextId('shops'), owner_id: user.id, rating: 0, reviews_count: 0,
      verification_status: 'pending', rejection_reason: '', documents: [], created_at: new Date().toISOString(),
      description: '', ...pickShopFields(data),
    };
    db.shops.push(shop);
    saveDb();
    return serializeShop(shop, { forOwner: true });
  },
  async updateMine(changes) {
    await delay(400);
    const shop = myShop(requireRole('shop_owner'));
    Object.assign(shop, pickShopFields(changes));
    saveDb();
    return serializeShop(shop, { forOwner: true });
  },
  async uploadDocument(type, file) {
    await delay(500);
    const shop = myShop(requireRole('shop_owner'));
    shop.documents = shop.documents.filter((d) => d.type !== type);
    shop.documents.push({ type, file: file?.name || String(file), uploaded_at: new Date().toISOString() });
    if (shop.verification_status === 'rejected') {
      shop.verification_status = 'pending';
      shop.rejection_reason = '';
    }
    saveDb();
    return serializeShop(shop, { forOwner: true });
  },
  async myProducts() {
    await delay(200);
    const shop = myShop(requireRole('shop_owner'));
    return getDb().products.filter((p) => p.shop_id === shop.id).sort((a, b) => a.size_litres - b.size_litres);
  },
  async saveProduct(data) {
    await delay(400);
    const shop = myShop(requireRole('shop_owner'));
    const db = getDb();
    const duplicate = db.products.find((p) => p.shop_id === shop.id && p.size_litres === Number(data.size_litres) && p.id !== data.id);
    if (duplicate) throw mockError(400, `You already sell ${data.size_litres} L. Edit that product instead.`, { size_litres: ['Size already exists.'] });
    const fields = {
      size_litres: Number(data.size_litres), name: `${data.size_litres} L drinking water`,
      water_price: Number(data.water_price), bottle_price: Number(data.bottle_price),
      is_available: Boolean(data.is_available), bottles_in_stock: Number(data.bottles_in_stock || 0),
      description: data.description || '',
    };
    if (data.id) {
      const product = db.products.find((p) => p.id === data.id && p.shop_id === shop.id);
      if (!product) throw mockError(404, 'Product not found.');
      Object.assign(product, fields);
      saveDb();
      return product;
    }
    const product = { id: nextId('products'), shop_id: shop.id, ...fields };
    db.products.push(product);
    saveDb();
    return product;
  },
  async deleteProduct(id) {
    await delay(300);
    const shop = myShop(requireRole('shop_owner'));
    const db = getDb();
    db.products = db.products.filter((p) => !(p.id === id && p.shop_id === shop.id));
    saveDb();
  },

  // ---- Shop owner: riders ----
  async riders() {
    await delay(200);
    const shop = myShop(requireRole('shop_owner'));
    return getDb().riders.filter((r) => r.shop_id === shop.id).map(serializeRider);
  },
  async addRider({ first_name, last_name, phone, email, vehicle }) {
    await delay(400);
    const shop = myShop(requireRole('shop_owner'));
    const db = getDb();
    const normalized = normalizeKenyanPhone(phone);
    if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw mockError(400, 'A user with that email already exists.', { email: ['Already used.'] });
    if (db.users.some((u) => u.phone === normalized)) throw mockError(400, 'A user with that phone already exists.', { phone: ['Already used.'] });
    // In the real API the rider gets an SMS/email invite to set a password.
    const user = { id: nextId('users'), role: 'rider', first_name, last_name, email, phone: normalized, password: SANDBOX_PASSWORD, date_joined: new Date().toISOString() };
    db.users.push(user);
    const rider = { id: nextId('riders'), user_id: user.id, shop_id: shop.id, vehicle, is_active: true };
    db.riders.push(rider);
    saveDb();
    return serializeRider(rider);
  },
  async setRiderActive(id, isActive) {
    await delay(300);
    const shop = myShop(requireRole('shop_owner'));
    const rider = getDb().riders.find((r) => r.id === id && r.shop_id === shop.id);
    if (!rider) throw mockError(404, 'Rider not found.');
    rider.is_active = isActive;
    saveDb();
    return serializeRider(rider);
  },

  // ---- Shop owner: sales ----
  // The real API will compute these numbers in SQL; the mock returns the same shape.
  async salesSummary({ days = 7 } = {}) {
    await delay(300);
    processPendingPayments();
    const shop = myShop(requireRole('shop_owner'));
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (days - 1));
    const orders = getDb().orders.filter((o) => o.shop_id === shop.id && o.status !== 'awaiting_payment' && new Date(o.created_at) >= since);
    const paid = orders.filter((o) => o.status === 'paid');
    const byProduct = {};
    paid.forEach((o) => o.items.forEach((i) => {
      const row = byProduct[i.size_litres] || { size_litres: i.size_litres, quantity: 0, water_revenue: 0, bottles_sold: 0, bottle_revenue: 0 };
      row.quantity += i.quantity;
      row.water_revenue += i.water_unit_price * i.quantity;
      if (i.with_bottle) { row.bottles_sold += i.quantity; row.bottle_revenue += i.bottle_unit_price * i.quantity; }
      byProduct[i.size_litres] = row;
    }));
    const byDay = Array.from({ length: days }, (_, n) => {
      const d = new Date(since);
      d.setDate(since.getDate() + n);
      const key = toLocalISODate(d);
      const dayPaid = paid.filter((o) => new Date(o.created_at).toDateString() === d.toDateString());
      return { date: key, orders: dayPaid.length, revenue: dayPaid.reduce((sum, o) => sum + o.total, 0) };
    });
    const unpaid = orders.filter((o) => o.status === 'delivered' && o.payment_status !== 'paid');
    return {
      days,
      revenue: paid.reduce((sum, o) => sum + o.total, 0),
      delivery_fees: paid.reduce((sum, o) => sum + o.delivery_fee, 0),
      orders_count: orders.length,
      paid_count: paid.length,
      cancelled_count: orders.filter((o) => ['rejected', 'cancelled', 'failed_delivery'].includes(o.status)).length,
      litres_delivered: paid.reduce((sum, o) => sum + o.items.reduce((n, i) => n + i.size_litres * i.quantity, 0), 0),
      by_product: Object.values(byProduct).sort((a, b) => a.size_litres - b.size_litres),
      by_day: byDay,
      unpaid_amount: unpaid.reduce((sum, o) => sum + o.total, 0),
      unpaid_orders: unpaid.map((o) => ({ id: o.id, reference: o.reference, total: o.total, payment_status: o.payment_status })),
    };
  },
};

const real = {
  list: async (params) => unwrap((await apiClient.get('/shops/', { params })).data),
  get: async (id) => (await apiClient.get(`/shops/${id}/`)).data,
  products: async (shopId) => unwrap((await apiClient.get(`/shops/${shopId}/products/`)).data),
  product: async (shopId, productId) => (await apiClient.get(`/shops/${shopId}/products/${productId}/`)).data,
  getMine: async () => (await apiClient.get('/my-shop/')).data,
  createMine: async (data) => (await apiClient.post('/my-shop/', data)).data,
  updateMine: async (changes) => (await apiClient.patch('/my-shop/', changes)).data,
  uploadDocument: async (type, file) => {
    const form = new FormData();
    form.append('type', type);
    form.append('file', file);
    return (await apiClient.post('/my-shop/documents/', form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  myProducts: async () => unwrap((await apiClient.get('/my-shop/products/')).data),
  saveProduct: async (data) => (data.id ? (await apiClient.put(`/my-shop/products/${data.id}/`, data)).data : (await apiClient.post('/my-shop/products/', data)).data),
  deleteProduct: async (id) => apiClient.delete(`/my-shop/products/${id}/`),
  riders: async () => unwrap((await apiClient.get('/my-shop/riders/')).data),
  addRider: async (data) => (await apiClient.post('/my-shop/riders/', data)).data,
  setRiderActive: async (id, isActive) => (await apiClient.patch(`/my-shop/riders/${id}/`, { is_active: isActive })).data,
  salesSummary: async (params) => (await apiClient.get('/my-shop/sales/summary/', { params })).data,
};

export const shopService = pick(mock, real);
