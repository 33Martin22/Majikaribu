// Stores JWT tokens. localStorage is simple and fine for this project; a
// note for later: httpOnly cookies are safer against XSS, and Django can
// set them if we decide to switch in Phase 3.

const ACCESS_KEY = 'mk_access_token';
const REFRESH_KEY = 'mk_refresh_token';

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set({ access, refresh }) {
    if (access) localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};
