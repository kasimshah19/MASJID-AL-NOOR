import { startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setUnauthorizedHandler } from '../api/axios.js';
import * as authApi from '../api/auth.api.js';
import AuthContext from './authContext.js';

/**
 * Provides cookie-backed authentication state across the application.
 * Never persists tokens or user objects in localStorage/sessionStorage.
 */
export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const unregister = setUnauthorizedHandler(() => {
      setUser(null);
      navigate('/login', { replace: true });
    });
    return unregister;
  }, [navigate]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    const restoreSession = async () => {
      try {
        const currentUser = await authApi.getMe({ signal: controller.signal });
        if (isActive) {
          setUser(currentUser);
          setError(null);
        }
      } catch (err) {
        if (!isActive || err?.isCanceled) return;
        // A 401 on initial /auth/me simply means the visitor is a guest
        setUser(null);
        if (err?.status !== 401) {
          setError(err);
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    restoreSession();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, []);

  const login = useCallback(async (credentials) => {
    setError(null);
    const loggedInUser = await authApi.login(credentials);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    setError(null);
    const createdUser = await authApi.register(payload);
    setUser(createdUser);
    return createdUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      // Batch user clearing with React Router v7's transition-based navigate so ProtectedRoute never intercepts
      startTransition(() => {
        setUser(null);
        setError(null);
        navigate('/', { replace: true });
      });
    }
  }, [navigate]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      loading,
      error,
      login,
      register,
      logout,
    }),
    [user, loading, error, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
