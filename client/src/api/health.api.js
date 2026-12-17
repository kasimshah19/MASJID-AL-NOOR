import api from './axios.js';

export const getHealth = async ({ signal } = {}) => {
  const { data } = await api.get('/health', { signal });
  return data;
};
