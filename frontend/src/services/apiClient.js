// One Axios instance for every call to the Django API.
// - Adds "Authorization: Bearer <access>" to each request.
// - When the API answers 401 (access token expired), it asks Simple JWT for
//   a new access token with the refresh token, then retries the request once.
// - If refreshing fails, it clears tokens and fires "mk:logout" so
//   AuthContext can send the user to the login page.
import axios from 'axios';
import { API_URL } from './config';
import { tokenStorage } from './tokenStorage';

const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshPromise = null; // shared so parallel 401s trigger only one refresh

async function refreshAccessToken() {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) throw new Error('No refresh token');
  const { data } = await axios.post(`${API_URL}/auth/token/refresh/`, { refresh });
  tokenStorage.set(data); // Simple JWT returns { access } (and { refresh } if rotation is on)
  return data.access;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthCall = original?.url?.includes('/auth/token');
    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        refreshPromise = refreshPromise || refreshAccessToken();
        const access = await refreshPromise;
        original.headers.Authorization = `Bearer ${access}`;
        return apiClient(original);
      } catch (refreshError) {
        tokenStorage.clear();
        window.dispatchEvent(new Event('mk:logout'));
        return Promise.reject(refreshError);
      } finally {
        refreshPromise = null;
      }
    }
    return Promise.reject(error);
  },
);

/** Turn any API error into a readable message for the UI. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data;
  if (data?.detail) return data.detail;
  if (data && typeof data === 'object') {
    const first = Object.values(data).flat()[0];
    if (typeof first === 'string') return first;
  }
  if (error?.message === 'Network Error') return 'Cannot reach the server. Check your connection.';
  return error?.message || fallback;
}

export default apiClient;
