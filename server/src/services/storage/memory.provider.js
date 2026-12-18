import crypto from 'node:crypto';
import { FILE_VISIBILITIES, STORAGE_PROVIDERS } from '../../config/constants.js';
import ApiError from '../../utils/ApiError.js';

/**
 * In-memory StorageProvider for automated unit/integration tests and credential-free local dev.
 * Refused automatically in production via env validation.
 */
export const createMemoryProvider = () => {
  const store = new Map();

  const isConfigured = () => true;

  const upload = async ({
    buffer,
    folder = 'masjid-al-noor',
    kind = 'generic',
    mimeType = 'application/octet-stream',
    visibility = FILE_VISIBILITIES.PUBLIC,
  }) => {
    const key = `${folder}/${kind}-${crypto.randomUUID()}`;
    const isPrivate = visibility === FILE_VISIBILITIES.PRIVATE;
    const url = isPrivate ? '' : `https://memory-storage.local/${key}`;

    store.set(key, {
      key,
      buffer: Buffer.from(buffer),
      size: buffer.length,
      mimeType,
      visibility,
      url,
      createdAt: new Date(),
    });

    return {
      key,
      url,
      size: buffer.length,
      mimeType,
      provider: STORAGE_PROVIDERS.MEMORY,
    };
  };

  const remove = async (key) => {
    if (!key) return false;
    return store.delete(key);
  };

  const getUrl = (key) => {
    const entry = store.get(key);
    if (!entry || entry.visibility !== FILE_VISIBILITIES.PUBLIC) {
      return '';
    }
    return entry.url;
  };

  const getSignedUrl = (key, { expiresInSeconds = 300 } = {}) => {
    const entry = store.get(key);
    if (!entry) {
      throw ApiError.notFound('Stored file not found');
    }
    const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const sig = crypto
      .createHash('sha256')
      .update(`${key}:${expiresAt}`)
      .digest('hex')
      .slice(0, 16);
    return `https://memory-storage.local/signed/${key}?expires=${expiresAt}&sig=${sig}`;
  };

  const clear = () => {
    store.clear();
  };

  return {
    isConfigured,
    upload,
    remove,
    getUrl,
    getSignedUrl,
    clear,
  };
};
