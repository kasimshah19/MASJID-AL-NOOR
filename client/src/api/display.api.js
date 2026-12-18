import api from './axios.js';

export const getTvDisplay = async ({ etag = null, signal } = {}) => {
  const response = await api.get('/display/tv', {
    signal,
    headers: etag ? { 'If-None-Match': etag } : undefined,
    validateStatus: (status) => (status >= 200 && status < 300) || status === 304,
  });

  if (response.status === 304) {
    return {
      notModified: true,
      etag: response.headers?.etag || etag,
    };
  }

  return {
    notModified: false,
    etag: response.headers?.etag || null,
    data: response.data?.data,
  };
};
