import {
  FILE_VISIBILITIES,
  STORED_FILE_KINDS,
} from '../config/constants.js';
import StoredFile from '../models/StoredFile.js';
import ApiError from '../utils/ApiError.js';
import { validateFile } from '../utils/fileValidation.js';
import { getStorage } from './storage/storage.factory.js';

/**
 * Check whether the active configured storage provider can accept uploads.
 */
export const isStorageConfigured = (provider = getStorage()) =>
  Boolean(provider && provider.isConfigured());

/**
 * Validate magic bytes & size, upload via configured StorageProvider, and persist StoredFile metadata.
 */
export const saveFile = async (
  {
    buffer,
    allowedTypes = ['jpeg', 'png', 'webp'],
    maxBytes = 5 * 1024 * 1024,
    folder = 'masjid-al-noor',
    kind = STORED_FILE_KINDS.GENERIC,
    visibility = FILE_VISIBILITIES.PUBLIC,
    uploadedBy = null,
    entityType = 'Generic',
    entityId = null,
  },
  provider = getStorage()
) => {
  const validated = validateFile({ buffer, allowedTypes, maxBytes });
  const uploadResult = await provider.upload({
    buffer,
    folder,
    kind,
    mimeType: validated.mimeType,
    visibility,
  });

  const storedFile = await StoredFile.create({
    key: uploadResult.key,
    provider: uploadResult.provider,
    url: uploadResult.url,
    kind,
    visibility,
    mimeType: uploadResult.mimeType,
    size: uploadResult.size,
    uploadedBy,
    entityType,
    entityId: entityId ? String(entityId) : null,
  });

  return storedFile;
};

/**
 * Soft-delete StoredFile metadata and remove underlying asset from the provider (best effort).
 * Legacy pre-Phase 10 keys without a StoredFile row still attempt provider deletion cleanly.
 */
export const removeFile = async (
  keyOrId,
  actorId = null,
  provider = getStorage()
) => {
  if (!keyOrId) return false;

  const isObjectId = /^[a-fA-F0-9]{24}$/.test(String(keyOrId));
  const storedFile = await StoredFile.findOne(
    isObjectId
      ? { $or: [{ _id: keyOrId }, { key: keyOrId }] }
      : { key: String(keyOrId) }
  );

  const storageKey = storedFile ? storedFile.key : String(keyOrId);
  const targetProvider = storedFile?.provider
    ? getStorage(storedFile.provider)
    : provider;

  await targetProvider.remove(storageKey);

  if (storedFile) {
    await storedFile.softDelete(actorId);
  }

  return true;
};

/**
 * Resolve public URL or short-lived signed URL for an active StoredFile record.
 */
export const getFileAccess = async (
  idOrKey,
  { expiresInSeconds = 300 } = {},
  providerOverride = null
) => {
  const isObjectId = /^[a-fA-F0-9]{24}$/.test(String(idOrKey));
  const storedFile = await StoredFile.findOne(
    isObjectId
      ? { $or: [{ _id: idOrKey }, { key: idOrKey }] }
      : { key: String(idOrKey) }
  );

  if (!storedFile) {
    throw ApiError.notFound('Stored file not found');
  }

  const provider = providerOverride || getStorage(storedFile.provider);

  if (storedFile.visibility === FILE_VISIBILITIES.PRIVATE) {
    return {
      id: String(storedFile._id),
      key: storedFile.key,
      visibility: storedFile.visibility,
      mimeType: storedFile.mimeType,
      url: provider.getSignedUrl(storedFile.key, { expiresInSeconds }),
    };
  }

  return {
    id: String(storedFile._id),
    key: storedFile.key,
    visibility: storedFile.visibility,
    mimeType: storedFile.mimeType,
    url: storedFile.url || provider.getUrl(storedFile.key),
  };
};
