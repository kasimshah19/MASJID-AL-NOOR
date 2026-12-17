import api from './axios.js';

export const getProfile = async ({ signal } = {}) => {
  const { data } = await api.get('/profile', { signal });
  return data.data.user;
};

export const updateProfile = async (payload) => {
  const { data } = await api.patch('/profile', payload);
  return data.data.user;
};

export const changePassword = async (payload) => {
  const { data } = await api.patch('/profile/password', payload);
  return data;
};
