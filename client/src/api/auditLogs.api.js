import api from './axios.js';

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
  );

export const getAuditLogs = async (params = {}, { signal } = {}) => {
  const { data } = await api.get('/audit-logs', {
    params: cleanParams(params),
    signal,
  });
  return data;
};

export const getAuditLogById = async (id, { signal } = {}) => {
  const { data } = await api.get(`/audit-logs/${id}`, { signal });
  return data.data;
};

export const getAuditLogActions = async ({ signal } = {}) => {
  const { data } = await api.get('/audit-logs/actions', { signal });
  return data.data?.actions || [];
};
