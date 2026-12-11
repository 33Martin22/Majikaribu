// Global login state. Any component can call useAuth() to read the current
// user or to log in/out, without passing props through every level.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // true while we check a saved token on first load, so protected pages
  // don't flash the login screen for a logged-in user.
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!authService.hasSession()) {
        setInitializing(false);
        return;
      }
      try {
        const current = await authService.getCurrentUser();
        if (active) setUser(current);
      } catch {
        authService.logout();
      } finally {
        if (active) setInitializing(false);
      }
    }
    restoreSession();

    // apiClient fires this when the refresh token is no longer valid.
    const handleForcedLogout = () => setUser(null);
    window.addEventListener('mk:logout', handleForcedLogout);
    return () => {
      active = false;
      window.removeEventListener('mk:logout', handleForcedLogout);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const loggedIn = await authService.login(credentials);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(async (payload) => {
    const created = await authService.register(payload);
    setUser(created);
    return created;
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
  }, []);

  const updateUser = useCallback((changes) => setUser((prev) => ({ ...prev, ...changes })), []);

  const value = useMemo(
    () => ({ user, isAuthenticated: Boolean(user), initializing, login, register, logout, updateUser }),
    [user, initializing, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
