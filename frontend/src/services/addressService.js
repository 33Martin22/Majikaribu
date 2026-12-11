// Customer delivery addresses.
import apiClient from './apiClient';
import { pick, unwrap } from './serviceHelpers';
import { delay, getDb, mockError, nextId, requireRole, saveDb } from './mock/mockDb';

const FIELDS = ['label', 'estate', 'building', 'house_no', 'landmark', 'lat', 'lng', 'is_default'];

const mock = {
  async list() {
    await delay(200);
    const user = requireRole('customer');
    return getDb().addresses.filter((a) => a.customer_id === user.id).sort((a, b) => Number(b.is_default) - Number(a.is_default));
  },
  async save(data) {
    await delay(350);
    const user = requireRole('customer');
    const db = getDb();
    const mine = db.addresses.filter((a) => a.customer_id === user.id);
    let address;
    if (data.id) {
      address = mine.find((a) => a.id === data.id);
      if (!address) throw mockError(404, 'Address not found.');
    } else {
      address = { id: nextId('addresses'), customer_id: user.id };
      db.addresses.push(address);
    }
    FIELDS.forEach((k) => { if (k in data) address[k] = data[k]; });
    // The first address, or one marked default, becomes the only default.
    if (address.is_default || mine.length === 0) {
      db.addresses.forEach((a) => { if (a.customer_id === user.id) a.is_default = a.id === address.id; });
    }
    saveDb();
    return address;
  },
  async remove(id) {
    await delay(300);
    const user = requireRole('customer');
    const db = getDb();
    const address = db.addresses.find((a) => a.id === id && a.customer_id === user.id);
    if (!address) throw mockError(404, 'Address not found.');
    if (db.schedules.some((s) => s.address_id === id && s.is_active)) throw mockError(400, 'An active schedule uses this address. Change the schedule first.');
    db.addresses = db.addresses.filter((a) => a.id !== id);
    if (address.is_default) {
      const next = db.addresses.find((a) => a.customer_id === user.id);
      if (next) next.is_default = true;
    }
    saveDb();
  },
};

const real = {
  list: async () => unwrap((await apiClient.get('/addresses/')).data),
  save: async (data) => (data.id ? (await apiClient.patch(`/addresses/${data.id}/`, data)).data : (await apiClient.post('/addresses/', data)).data),
  remove: async (id) => apiClient.delete(`/addresses/${id}/`),
};

export const addressService = pick(mock, real);
