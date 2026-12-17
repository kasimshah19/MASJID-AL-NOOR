import api from './axios.js';

export const getSettings = async ({ signal } = {}) => {
  const { data } = await api.get('/settings', { signal });
  return data.data;
};

export const getAdminSettingsMeta = async ({ signal } = {}) => {
  const { data } = await api.get('/settings/admin-meta', { signal });
  return data.data;
};

export const updateSettings = async (payload) => {
  const { data } = await api.patch('/settings', payload);
  return data.data;
};

export const uploadSettingsImage = async (kind, file, onUploadProgress) => {
  const formData = new FormData();
  formData.append('image', file);

  const { data } = await api.post(`/settings/images/${kind}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
  });
  return data.data;
};

export const deleteSettingsImage = async (kind) => {
  const { data } = await api.delete(`/settings/images/${kind}`);
  return data.data;
};
