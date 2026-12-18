import api from './axios.js';

export const getPrayerTimes = async ({ signal } = {}) => {
  const { data } = await api.get('/prayer-times', { signal });
  return data.data;
};

export const getPrayerScheduleDay = async ({ date, signal } = {}) => {
  const { data } = await api.get('/prayer-times/schedule', {
    params: date ? { date } : undefined,
    signal,
  });
  return data.data;
};

export const getPrayerScheduleMonth = async ({ year, month, signal } = {}) => {
  const params = {};
  if (year) params.year = year;
  if (month) params.month = month;
  const { data } = await api.get('/prayer-times/schedule/month', {
    params,
    signal,
  });
  return data.data;
};

export const updateAllPrayers = async (payload) => {
  const { data } = await api.put('/prayer-times', payload);
  return Array.isArray(data.warnings) && data.warnings.length > 0
    ? { ...data.data, warnings: data.warnings }
    : data.data;
};

export const updateOnePrayer = async (name, payload) => {
  const { data } = await api.patch(`/prayer-times/${name}`, payload);
  return Array.isArray(data.warnings) && data.warnings.length > 0
    ? { ...data.data, warnings: data.warnings }
    : data.data;
};
