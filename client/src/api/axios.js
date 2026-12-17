import axios from 'axios';
import {
  beginInitialRequestWatch,
  settleInitialRequestWatch,
} from '../utils/coldStart.js';

let unauthorizedHandler = null;
let passwordChangeRequiredHandler = null;

/**
 * Register a callback (from AuthContext) to clear auth state and redirect on 401.
 */
export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
};

/**
 * Register a callback to redirect users with temporary passwords without logging them out.
 */
export const setPasswordChangeRequiredHandler = (handler) => {
  passwordChangeRequiredHandler = handler;
  return () => {
    if (passwordChangeRequiredHandler === handler) {
      passwordChangeRequiredHandler = null;
    }
  };
};

const defaultBaseUrl = import.meta.env.PROD
  ? '/api'
  : 'http://localhost:5000/api';

/**
 * Shared Axios instance configured with backend base URL and credentials support.
 * Defaults to "/api" in production builds (Vercel proxy mode).
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || defaultBaseUrl,
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    beginInitialRequestWatch();
    return config;
  },
  (error) => {
    settleInitialRequestWatch();
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    settleInitialRequestWatch();
    return response;
  },
  (error) => {
    settleInitialRequestWatch();
    const isCanceled = axios.isCancel(error) || error.code === 'ERR_CANCELED';
    const status = error.response?.status ?? null;
    const errorCode = error.response?.data?.code || null;
    const requestUrl = error.config?.url || '';

    const isExpectedAuthCheck =
      requestUrl.includes('/auth/me') ||
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/dev/rbac/');

    // Redirect temporary-password accounts to Profile without clearing session
    if (!isCanceled && status === 403 && errorCode === 'PASSWORD_CHANGE_REQUIRED') {
      passwordChangeRequiredHandler?.();
    } else if (
      !isCanceled &&
      status === 401 &&
      !isExpectedAuthCheck &&
      !error.config?._skipAuthRedirect
    ) {
      // Only 401 clears auth state and redirects; regular 403 (forbidden) keeps session active
      unauthorizedHandler?.();
    }

    const normalized = {
      message:
        error.response?.data?.message ||
        error.message ||
        'An unexpected error occurred',
      status,
      code: errorCode,
      errors: Array.isArray(error.response?.data?.errors)
        ? error.response.data.errors
        : [],
      isCanceled,
    };

    return Promise.reject(normalized);
  }
);

export default api;
