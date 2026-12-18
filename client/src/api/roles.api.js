import api from './axios.js';

export const getRoles = async ({ signal } = {}) => {
  const { data } = await api.get('/roles', { signal });
  return data.data;
};

export const getPermissionCatalog = async ({ signal } = {}) => {
  const { data } = await api.get('/roles/permissions', { signal });
  return data.data;
};
