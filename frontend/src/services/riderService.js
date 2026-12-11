// The logged-in rider's own profile (which shop they deliver for).
import apiClient from './apiClient';
import { pick } from './serviceHelpers';
import { delay, getDb, mockError, requireRole } from './mock/mockDb';

const mock = {
  async me() {
    await delay(150);
    const user = requireRole('rider');
    const db = getDb();
    const rider = db.riders.find((r) => r.user_id === user.id);
    if (!rider) throw mockError(404, 'You are not linked to a shop yet.');
    const shop = db.shops.find((s) => s.id === rider.shop_id);
    return { ...rider, shop: { id: shop.id, name: shop.name, phone: shop.phone, address: shop.address, estate: shop.estate, lat: shop.lat, lng: shop.lng } };
  },
};

const real = {
  me: async () => (await apiClient.get('/rider/me/')).data,
};

export const riderService = pick(mock, real);
