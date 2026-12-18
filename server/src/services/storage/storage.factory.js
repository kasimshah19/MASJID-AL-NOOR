import env from '../../config/env.js';
import { STORAGE_PROVIDERS } from '../../config/constants.js';
import { createCloudinaryProvider } from './cloudinary.provider.js';
import { createDisabledProvider } from './disabled.provider.js';
import { createMemoryProvider } from './memory.provider.js';

const providerCache = new Map();

export const createStorageProvider = (providerName = env.storageProvider) => {
  switch (providerName) {
    case STORAGE_PROVIDERS.CLOUDINARY: {
      const provider = createCloudinaryProvider();
      return provider.isConfigured() ? provider : createDisabledProvider();
    }
    case STORAGE_PROVIDERS.MEMORY:
      return createMemoryProvider();
    case STORAGE_PROVIDERS.NONE:
    default:
      return createDisabledProvider();
  }
};

/**
 * Factory returning the active StorageProvider instance configured for this server.
 */
export const getStorage = (providerName = env.storageProvider) => {
  if (!providerCache.has(providerName)) {
    providerCache.set(providerName, createStorageProvider(providerName));
  }
  return providerCache.get(providerName);
};
