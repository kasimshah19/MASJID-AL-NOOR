import api from './axios.js';

export const getUsers = async (params = {}, { signal } = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== '' && value !== 'ALL'
    )
  );
  const { data } = await api.get('/users', { params: cleanParams, signal });
  return data;
};

export const getUserStats = async ({ signal } = {}) => {
  const { data } = await api.get('/users/stats', { signal });
  return data.data;
};

export const getUserById = async (id, { signal } = {}) => {
  const { data } = await api.get(`/users/${id}`, { signal });
  return data.data.user;
};

export const createUser = async (payload) => {
  const { data } = await api.post('/users', payload);
  return data.data;
};

export const updateUserDetails = async (id, payload) => {
  const { data } = await api.patch(`/users/${id}`, payload);
  return data.data.user;
};

export const resetUserPassword = async (id) => {
  const { data } = await api.post(`/users/${id}/reset-password`);
  return data.data;
};

export const updateUserRoles = async (id, roles) => {
  const { data } = await api.put(`/users/${id}/roles`, { roles });
  return data.data.user;
};

/**
 * @deprecated Prefer updateUserRoles(id, roles).
 */
export const updateUserRole = async (id, role) => {
  const { data } = await api.patch(`/users/${id}/role`, { role });
  return data.data.user;
};

export const updateUserStatus = async (id, isActive) => {
  const { data } = await api.patch(`/users/${id}/status`, { isActive });
  return data.data.user;
};
