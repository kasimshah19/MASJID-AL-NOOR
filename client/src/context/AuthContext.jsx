import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  setPasswordChangeRequiredHandler,
  setUnauthorizedHandler,
} from '../api/axios.js';
import * as authApi from '../api/auth.api.js';
import AuthContext from './authContext.js';

const AUTH_CHANNEL_NAME = 'masjid-auth';

/**
 * Provides cookie-backed authentication, permissions, and cross-tab sync.
 * Never persists tokens, user objects, or permissions in localStorage/sessionStorage.
 */
export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const channelRef = useRef(null);

  const postAuthEvent = useCallback((type) => {
    try {
      channelRef.current?.postMessage({ type });
    } catch {
      // Ignore if channel is unavailable or closed
    }
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;

    const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    channelRef.current = channel;

    channel.onmessage = (event) => {
      const eventType = event?.data?.type;
      if (eventType === 'LOGOUT') {
        startTransition(() => {
          setUser(null);
          setPermissions([]);
          setError(null);
          navigate('/login', { replace: true });
        });
      } else if (eventType === 'EXPIRED') {
        startTransition(() => {
          setUser(null);
          setPermissions([]);
          setError(null);
          navigate('/login', { replace: true, state: { reason: 'expired' } });
        });
      }
    };

    return () => {
      if (channelRef.current === channel) {
        channelRef.current = null;
      }
      channel.close();
    };
  }, [navigate]);

  useEffect(() => {
    const unregister = setUnauthorizedHandler(() => {
      postAuthEvent('EXPIRED');
      startTransition(() => {
        setUser(null);
        setPermissions([]);
        navigate('/login', { replace: true, state: { reason: 'expired' } });
      });
    });
    return unregister;
  }, [navigate, postAuthEvent]);

  useEffect(() => {
    const unregister = setPasswordChangeRequiredHandler(() => {
      startTransition(() => {
        setUser((prev) => (prev ? { ...prev, mustChangePassword: true } : prev));
        navigate('/dashboard/profile?force=1', { replace: true });
      });
    });
    return unregister;
  }, [navigate]);

  const refreshUser = useCallback(async ({ signal } = {}) => {
    try {
      const result = await authApi.getMe({ signal });
      setUser(result.user);
      setPermissions(Array.isArray(result.permissions) ? result.permissions : []);
      setError(null);
      return result.user;
    } catch (err) {
      if (err?.isCanceled) return null;
      setUser(null);
      setPermissions([]);
      if (err?.status !== 401) {
        setError(err);
      }
      return null;
    }
  }, []);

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
      postAuthEvent('LOGOUT');
      // Batch user clearing with React Router v7's transition navigate so ProtectedRoute never intercepts
      startTransition(() => {
        setUser(null);
        setPermissions([]);
        setError(null);
        navigate('/', { replace: true });
      });
    }
  }, [navigate, postAuthEvent]);

  const updateUserLocally = useCallback((nextUser) => {
    setUser((prev) => {
      if (!prev) return nextUser || null;
      return nextUser ? { ...prev, ...nextUser } : prev;
    });
  }, []);

  const hasPermission = useCallback(
    (permission) => Boolean(permission && permissions.includes(permission)),
    [permissions]
  );

  const hasAnyPermission = useCallback(
    (...perms) => perms.flat().some((p) => Boolean(p && permissions.includes(p))),
    [permissions]
  );

  const hasAllPermissions = useCallback(
    (...perms) => {
      const flat = perms.flat().filter(Boolean);
      return flat.length > 0 && flat.every((p) => permissions.includes(p));
    },
    [permissions]
  );

  const hasRole = useCallback(
    (...roles) => {
      if (!user) return false;
      const flat = roles.flat();
      const userRoles =
        Array.isArray(user.roles) && user.roles.length > 0
          ? user.roles
          : user.role
            ? [user.role]
            : [];
      return flat.some((r) => userRoles.includes(r));
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      permissions,
      isAuthenticated: Boolean(user),
      mustChangePassword: Boolean(user?.mustChangePassword),
      loading,
      error,
      login,
      register,
      logout,
      refreshUser,
      updateUserLocally,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      hasRole,
    }),
    [
      user,
      permissions,
      loading,
      error,
      login,
      register,
      logout,
      refreshUser,
      updateUserLocally,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      hasRole,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
