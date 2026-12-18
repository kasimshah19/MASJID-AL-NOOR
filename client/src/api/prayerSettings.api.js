import api from './axios.js';

export const getPrayerSettings = async ({ signal } = {}) => {
  const { data } = await api.get('/prayer-settings', { signal });
  return data.data;
};

export const patchPrayerSettings = async (payload) => {
  const { data } = await api.patch('/prayer-settings', payload);
  return {
    settings: data.data,
    warnings: data.warnings || [],
    verificationInvalidated: Boolean(data.verificationInvalidated),
  };
};

export const previewPrayerSettings = async (payload) => {
  const { data } = await api.post('/prayer-settings/preview', payload);
  return data.data;
};

export const verifyPrayerSettings = async (payload = {}) => {
  const { data } = await api.post('/prayer-settings/verify', payload);
  return data.data;
};

export const switchPrayerMode = async (mode) => {
  const { data } = await api.patch('/prayer-settings/mode', { mode });
  return data.data;
};
