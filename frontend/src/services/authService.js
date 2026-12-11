// Authentication API. Pages and AuthContext call these functions and never
// care whether the data comes from mock storage or Django.
import apiClient from './apiClient';
import { USE_MOCK } from './config';
import { tokenStorage } from './tokenStorage';
import { currentUser, delay, getDb, mockError, nextId, publicUser, saveDb } from './mock/mockDb';
import { normalizeKenyanPhone } from '../utils/validators';

// ---- Mock implementation ---------------------------------------------------
const mockTokenFor = (user) => ({ access: `mock-access.${user.id}`, refresh: `mock-refresh.${user.id}` });


const mock = {
  async login({ email, password }) {
    await delay();
    const user = getDb().users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || user.password !== password) {
      throw mockError(401, 'No active account found with the given credentials.');
    }
    tokenStorage.set(mockTokenFor(user));
    return publicUser(user);
  },

  async register({ first_name, last_name, email, phone, password, role }) {
    await delay();
    const db = getDb();
    const normalizedPhone = normalizeKenyanPhone(phone);
    if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      throw mockError(400, 'A user with that email already exists.', { email: ['A user with that email already exists.'] });
    }
    if (db.users.some((u) => u.phone === normalizedPhone)) {
      throw mockError(400, 'A user with that phone number already exists.', { phone: ['A user with that phone number already exists.'] });
    }
    const user = {
      id: nextId('users'), role, first_name, last_name, email: email.trim(),
      phone: normalizedPhone, password, date_joined: new Date().toISOString(),
    };
    db.users.push(user);
    saveDb();
    tokenStorage.set(mockTokenFor(user));
    return publicUser(user);
  },

  async getCurrentUser() {
    await delay(150);
    return publicUser(currentUser());
  },
};

// ---- Real Django implementation (connected in Phase 3) ---------------------
const real = {
  async login({ email, password }) {
    const { data } = await apiClient.post('/auth/token/', { email, password });
    tokenStorage.set(data);
    return real.getCurrentUser();
  },
  async register(payload) {
    await apiClient.post('/auth/register/', { ...payload, phone: normalizeKenyanPhone(payload.phone) });
    return real.login(payload);
  },
  async getCurrentUser() {
    const { data } = await apiClient.get('/auth/me/');
    return data;
  },
};

const impl = USE_MOCK ? mock : real;

export const authService = {
  login: (credentials) => impl.login(credentials),
  register: (payload) => impl.register(payload),
  getCurrentUser: () => impl.getCurrentUser(),
  hasSession: () => Boolean(tokenStorage.getAccess()),
  logout: () => tokenStorage.clear(),
};
