// Profile updates for the logged-in user.
import apiClient from './apiClient';
import { pick } from './serviceHelpers';
import { currentUser, delay, getDb, mockError, publicUser, saveDb } from './mock/mockDb';
import { normalizeKenyanPhone } from '../utils/validators';

const mock = {
  async updateProfile({ first_name, last_name, email, phone }) {
    await delay(400);
    const user = currentUser();
    const db = getDb();
    const normalized = normalizeKenyanPhone(phone);
    if (db.users.some((u) => u.id !== user.id && u.email.toLowerCase() === email.toLowerCase())) throw mockError(400, 'That email is already used.', { email: ['That email is already used.'] });
    if (db.users.some((u) => u.id !== user.id && u.phone === normalized)) throw mockError(400, 'That phone number is already used.', { phone: ['That phone number is already used.'] });
    Object.assign(user, { first_name, last_name, email, phone: normalized });
    saveDb();
    return publicUser(user);
  },
  async changePassword({ current_password, new_password }) {
    await delay(400);
    const user = currentUser();
    if (user.password !== current_password) throw mockError(400, 'Your current password is wrong.', { current_password: ['Wrong password.'] });
    user.password = new_password;
    saveDb();
  },
};

const real = {
  updateProfile: async (data) => (await apiClient.patch('/auth/me/', { ...data, phone: normalizeKenyanPhone(data.phone) })).data,
  changePassword: async (data) => apiClient.post('/auth/change-password/', data),
};

export const userService = pick(mock, real);
