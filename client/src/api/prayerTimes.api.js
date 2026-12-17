import api from './axios.js';

export const getPrayerTimes = async ({ signal } = {}) => {
  const { data } = await api.get('/prayer-times', { signal });
  return data.data;
};

export const updateAllPrayers = async (payload) => {
  const { data } = await api.put('/prayer-times', payload);
  return data.data;
};

export const updateOnePrayer = async (name, payload) => {
  const { data } = await api.patch(`/prayer-times/${name}`, payload);
  return data.data;
};
