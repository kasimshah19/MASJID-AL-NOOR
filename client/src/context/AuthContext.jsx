import { startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setUnauthorizedHandler } from '../api/axios.js';
import * as authApi from '../api/auth.api.js';
import AuthContext from './authContext.js';

/**
 * Provides cookie-backed authentication and permission state across the application.
 * Never persists tokens, user objects, or permissions in localStorage/sessionStorage.
 */
export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const unregister = setUnauthorizedHandler(() => {
      startTransition(() => {
        setUser(null);
        setPermissions([]);
        navigate('/login', { replace: true });
      });
    });
    return unregister;
  }, [navigate]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    const restoreSession = async () => {
      try {
        const result = await authApi.getMe({ signal: controller.signal });
        if (isActive) {
          setUser(result.user);
          setPermissions(Array.isArray(result.permissions) ? result.permissions : []);
          setError(null);
        }
      } catch (err) {
        if (!isActive || err?.isCanceled) return;
        // A 401 on initial /auth/me simply means the visitor is a guest
        setUser(null);
        setPermissions([]);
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
    const result = await authApi.login(credentials);
    setUser(result.user);
    setPermissions(Array.isArray(result.permissions) ? result.permissions : []);
    return result.user;
  }, []);

  const register = useCallback(async (payload) => {
    setError(null);
    const result = await authApi.register(payload);
    setUser(result.user);
    setPermissions(Array.isArray(result.permissions) ? result.permissions : []);
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      // Batch user clearing with React Router v7's transition-based navigate so ProtectedRoute never intercepts
      startTransition(() => {
        setUser(null);
        setPermissions([]);
        setError(null);
        navigate('/', { replace: true });
      });
    }
  }, [navigate]);

  const hasPermission = useCallback(
    (permission) => Boolean(permission && permissions.includes(permission)),
    [permissions]
  );

  const hasRole = useCallback(
    (...roles) => Boolean(user?.role && roles.includes(user.role)),
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      permissions,
      isAuthenticated: Boolean(user),
      loading,
      error,
      login,
      register,
      logout,
      hasPermission,
      hasRole,
    }),
    [user, permissions, loading, error, login, register, logout, hasPermission, hasRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
