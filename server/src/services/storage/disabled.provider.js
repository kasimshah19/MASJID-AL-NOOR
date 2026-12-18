import ApiError from '../../utils/ApiError.js';

/**
 * Disabled no-op StorageProvider used when STORAGE_PROVIDER="none" or credentials are absent.
 */
export const createDisabledProvider = () => ({
  isConfigured: () => false,
  upload: async () => {
    throw new ApiError(503, 'Image uploads are not configured on the server');
  },
  remove: async () => false,
  getUrl: () => '',
  getSignedUrl: () => {
    throw new ApiError(503, 'File storage is not configured on the server');
  },
});
