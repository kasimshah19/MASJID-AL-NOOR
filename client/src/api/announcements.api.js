import api from './axios.js';

const cleanQueryParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
  );

export const list = async (params = {}, { signal } = {}) => {
  const { data } = await api.get('/announcements', {
    params: cleanQueryParams(params),
    signal,
  });
  return data;
};

export const listTrash = async (params = {}, { signal } = {}) => {
  const { data } = await api.get('/announcements/trash', {
    params: cleanQueryParams(params),
    signal,
  });
  return data;
};

export const getById = async (id, { signal } = {}) => {
  const { data } = await api.get(`/announcements/${id}`, { signal });
  return data.data;
};

export const create = async (payload) => {
  const { data } = await api.post('/announcements', payload);
  return data.data;
};

export const update = async (id, payload) => {
  const { data } = await api.patch(`/announcements/${id}`, payload);
  return data.data;
};

export const remove = async (id) => {
  const { data } = await api.delete(`/announcements/${id}`);
  return data;
};

export const restore = async (id) => {
  const { data } = await api.post(`/announcements/${id}/restore`);
  return data.data;
};

// Named aliases kept for Phase 1-5 callers
export const getAnnouncements = list;
export const getAnnouncementById = getById;
