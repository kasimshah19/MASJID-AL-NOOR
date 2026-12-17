import api from './axios.js';

export const getPrayerTimes = async ({ signal } = {}) => {
  const { data } = await api.get('/prayer-times', { signal });
  return data.data;
};
