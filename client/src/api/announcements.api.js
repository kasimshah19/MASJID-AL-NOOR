import api from './axios.js';

export const getAnnouncements = async (params = {}, { signal } = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
  );
  const { data } = await api.get('/announcements', {
    params: cleanParams,
    signal,
  });
  return data;
};

export const getAnnouncementById = async (id, { signal } = {}) => {
  const { data } = await api.get(`/announcements/${id}`, { signal });
  return data.data;
};
