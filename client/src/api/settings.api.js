import api from './axios.js';

export const getSettings = async ({ signal } = {}) => {
  const { data } = await api.get('/settings', { signal });
  return data.data;
};
