import api from './axios.js';

export const listOverrides = async ({ page = 1, limit = 10, upcoming = 'true', prayer, signal } = {}) => {
  const params = { page, limit, upcoming };
  if (prayer) params.prayer = prayer;
  const { data } = await api.get('/prayer-overrides', { params, signal });
  return data;
};

export const createOverride = async (payload) => {
  const { data } = await api.post('/prayer-overrides', payload);
  return {
    override: data.data,
    warnings: data.warnings || [],
  };
};

export const patchOverride = async (id, payload) => {
  const { data } = await api.patch(`/prayer-overrides/${id}`, payload);
  return {
    override: data.data,
    warnings: data.warnings || [],
  };
};

export const deleteOverride = async (id) => {
  const { data } = await api.delete(`/prayer-overrides/${id}`);
  return data.data;
};
