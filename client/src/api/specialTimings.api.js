import api from './axios.js';

export const getPublicSpecialTimings = async ({ signal } = {}) => {
  const { data } = await api.get('/special-timings', { signal });
  return data.data;
};

export const getAdminSpecialTimings = async ({ signal } = {}) => {
  const { data } = await api.get('/special-timings/admin', { signal });
  return data.data;
};

export const putSpecialTiming = async (type, hijriYear, payload) => {
  const { data } = await api.put(`/special-timings/${type}/${hijriYear}`, payload);
  return data.data;
};

export const deleteSpecialTiming = async (type, hijriYear) => {
  const { data } = await api.delete(`/special-timings/${type}/${hijriYear}`);
  return data.data;
};
