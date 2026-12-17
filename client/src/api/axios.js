import axios from 'axios';

let unauthorizedHandler = null;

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
 * Shared Axios instance configured with backend base URL and credentials support.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isCanceled = axios.isCancel(error) || error.code === 'ERR_CANCELED';
    const status = error.response?.status ?? null;
    const requestUrl = error.config?.url || '';

    const isExpectedAuthCheck =
      requestUrl.includes('/auth/me') ||
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/dev/rbac/');

    // Only 401 clears auth state and redirects; 403 (forbidden) keeps the session active
    if (
      !isCanceled &&
      status === 401 &&
      !isExpectedAuthCheck &&
      !error.config?._skipAuthRedirect
    ) {
      unauthorizedHandler?.();
    }

    const normalized = {
      message:
        error.response?.data?.message ||
        error.message ||
        'An unexpected error occurred',
      status,
      errors: Array.isArray(error.response?.data?.errors)
        ? error.response.data.errors
        : [],
      isCanceled,
    };

    return Promise.reject(normalized);
  }
);

export default api;
