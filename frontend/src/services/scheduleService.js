// Recurring deliveries (weekly on chosen days, or monthly on a day).
// In Phase 2 a daily Django management command turns due schedules into orders.
import apiClient from './apiClient';
import { pick, unwrap } from './serviceHelpers';
import { delay, getDb, mockError, nextId, requireRole, saveDb } from './mock/mockDb';
import { WEEKDAYS } from '../utils/constants';
import { toLocalISODate } from '../utils/formatters';

/** Next date (YYYY-MM-DD) a schedule will deliver, from today. */
// The next `count` delivery dates of a schedule, as "YYYY-MM-DD" strings.
export function upcomingRunDates(schedule, count = 1, from = new Date()) {
  if (!schedule.is_active) return [];
  const dates = [];
  const start = new Date(Math.max(new Date(`${schedule.start_date}T00:00`).getTime(), new Date(from.toDateString()).getTime()));
  for (let i = 0; i < 400 && dates.length < count; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const weekday = WEEKDAYS[(d.getDay() + 6) % 7]; // JS: Sunday=0 → our list starts Monday
    const matches = schedule.frequency === 'weekly' ? schedule.weekdays.includes(weekday) : d.getDate() === Number(schedule.day_of_month);
    if (matches && (!schedule.end_date || d <= new Date(`${schedule.end_date}T00:00`))) {
      dates.push(toLocalISODate(d));
    }
  }
  return dates;
}

export function nextRunDate(schedule, from = new Date()) {
  return upcomingRunDates(schedule, 1, from)[0] || null;
}

function serialize(s) {
  const db = getDb();
  const shop = db.shops.find((x) => x.id === s.shop_id);
  const address = db.addresses.find((a) => a.id === s.address_id);
  const items = s.items.map((i) => {
    const p = db.products.find((x) => x.id === i.product_id);
    return { ...i, name: p?.name, size_litres: p?.size_litres, water_price: p?.water_price, bottle_price: p?.bottle_price };
  });
  return { ...s, items, shop: { id: shop.id, name: shop.name }, address: address ? { id: address.id, label: address.label, estate: address.estate } : null, next_run_date: nextRunDate(s) };
}

function validate(data) {
  const errors = {};
  if (!data.shop_id) errors.shop_id = ['Choose a shop.'];
  if (!data.address_id) errors.address_id = ['Choose an address.'];
  if (!data.items?.length) errors.items = ['Add at least one product.'];
  if (data.frequency === 'weekly' && !data.weekdays?.length) errors.weekdays = ['Pick at least one day.'];
  if (data.frequency === 'monthly' && !(data.day_of_month >= 1 && data.day_of_month <= 28)) errors.day_of_month = ['Pick a day from 1 to 28.'];
  if (Object.keys(errors).length) throw mockError(400, Object.values(errors)[0][0], errors);
}

const mock = {
  async list() {
    await delay(250);
    const user = requireRole('customer');
    return getDb().schedules.filter((s) => s.customer_id === user.id).map(serialize);
  },
  async get(id) {
    await delay(150);
    const user = requireRole('customer');
    const s = getDb().schedules.find((x) => x.id === Number(id) && x.customer_id === user.id);
    if (!s) throw mockError(404, 'Schedule not found.');
    return serialize(s);
  },
  async save(data) {
    await delay(400);
    const user = requireRole('customer');
    validate(data);
    const db = getDb();
    const fields = {
      shop_id: Number(data.shop_id), address_id: Number(data.address_id), frequency: data.frequency,
      weekdays: data.frequency === 'weekly' ? data.weekdays : [], day_of_month: data.frequency === 'monthly' ? Number(data.day_of_month) : null,
      time_slot: data.time_slot, items: data.items.map((i) => ({ product_id: Number(i.product_id), quantity: Number(i.quantity), with_bottle: Boolean(i.with_bottle) })),
      start_date: data.start_date, end_date: data.end_date || null,
    };
    if (data.id) {
      const s = db.schedules.find((x) => x.id === data.id && x.customer_id === user.id);
      if (!s) throw mockError(404, 'Schedule not found.');
      Object.assign(s, fields);
      saveDb();
      return serialize(s);
    }
    const s = { id: nextId('schedules'), customer_id: user.id, is_active: true, created_at: new Date().toISOString(), ...fields };
    db.schedules.push(s);
    saveDb();
    return serialize(s);
  },
  async setActive(id, isActive) {
    await delay(250);
    const user = requireRole('customer');
    const s = getDb().schedules.find((x) => x.id === id && x.customer_id === user.id);
    if (!s) throw mockError(404, 'Schedule not found.');
    s.is_active = isActive;
    saveDb();
    return serialize(s);
  },
  async remove(id) {
    await delay(250);
    const user = requireRole('customer');
    const db = getDb();
    db.schedules = db.schedules.filter((s) => !(s.id === id && s.customer_id === user.id));
    saveDb();
  },
};

const real = {
  list: async () => unwrap((await apiClient.get('/schedules/')).data),
  get: async (id) => (await apiClient.get(`/schedules/${id}/`)).data,
  save: async (data) => (data.id ? (await apiClient.put(`/schedules/${data.id}/`, data)).data : (await apiClient.post('/schedules/', data)).data),
  setActive: async (id, isActive) => (await apiClient.post(`/schedules/${id}/${isActive ? 'resume' : 'pause'}/`)).data,
  remove: async (id) => apiClient.delete(`/schedules/${id}/`),
};

export const scheduleService = pick(mock, real);
