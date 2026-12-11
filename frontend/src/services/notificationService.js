// In-app notifications (order and payment updates).
import apiClient from './apiClient';
import { pick, unwrap } from './serviceHelpers';
import { currentUser, delay, getDb, saveDb } from './mock/mockDb';
import { processPendingPayments } from './mock/mpesaSimulator';

const mock = {
  async list() {
    await delay(150);
    processPendingPayments();
    const user = currentUser();
    return getDb().notifications.filter((n) => n.user_id === user.id).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  },
  async markRead(id) {
    const user = currentUser();
    const n = getDb().notifications.find((x) => x.id === id && x.user_id === user.id);
    if (n) n.is_read = true;
    saveDb();
  },
  async markAllRead() {
    const user = currentUser();
    getDb().notifications.forEach((n) => { if (n.user_id === user.id) n.is_read = true; });
    saveDb();
  },
};

const real = {
  list: async () => unwrap((await apiClient.get('/notifications/')).data),
  markRead: async (id) => apiClient.post(`/notifications/${id}/read/`),
  markAllRead: async () => apiClient.post('/notifications/read-all/'),
};

export const notificationService = pick(mock, real);
