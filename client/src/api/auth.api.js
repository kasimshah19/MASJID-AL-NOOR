import api from './axios.js';

export const register = async (payload) => {
  const { data } = await api.post('/auth/register', payload);
  return data.data.user;
};

export const login = async (payload) => {
  const { data } = await api.post('/auth/login', payload);
  return data.data.user;
};

export const logout = async () => {
  const { data } = await api.post('/auth/logout');
  return data;
};

export const getMe = async ({ signal } = {}) => {
  const { data } = await api.get('/auth/me', { signal });
  return data.data.user;
};
