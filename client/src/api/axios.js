import axios from 'axios';

/**
 * Shared Axios instance configured with backend base URL and credentials support.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

export default api;
