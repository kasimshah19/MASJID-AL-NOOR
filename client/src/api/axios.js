import axios from 'axios';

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

    const normalized = {
      message:
        error.response?.data?.message ||
        error.message ||
        'An unexpected error occurred',
      status: error.response?.status ?? null,
      errors: Array.isArray(error.response?.data?.errors)
        ? error.response.data.errors
        : [],
      isCanceled,
    };

    return Promise.reject(normalized);
  }
);

export default api;
