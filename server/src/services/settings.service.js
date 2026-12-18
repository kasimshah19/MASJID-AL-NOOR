import {
  AUDIT_ACTIONS,
  FILE_VISIBILITIES,
  STORED_FILE_KINDS,
} from '../config/constants.js';
import MasjidSettings from '../models/MasjidSettings.js';
import ApiError from '../utils/ApiError.js';
import { recordAudit } from './audit.service.js';
import {
  isStorageConfigured,
  removeFile,
  saveFile,
} from './storage.service.js';

const SETTINGS_FIELDS = [
  'name',
  'arabicName',
  'tagline',
  'welcomeMessage',
  'aboutText',
  'establishedYear',
  'openingNote',
  'address',
  'phone',
  'email',
  'whatsappNumber',
  'googleMapsUrl',
  'facebookUrl',
  'instagramUrl',
  'youtubeUrl',
];

const toPublicSettings = (doc) => {
  if (!doc) return null;
  const json = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  delete json.imagePublicIds;
  delete json.__v;
  return json;
};

/**
 * Retrieve the singleton masjid settings document (populating updatedBy name only).
 */
export const getMasjidSettings = async () => {
  const settings = await MasjidSettings.getSettings();
  await settings.populate('updatedBy', 'name');
  return toPublicSettings(settings);
};

/**
 * Admin-only metadata letting the dashboard enable/disable image upload controls.
 */
export const getAdminSettingsMeta = () => ({
  uploadsEnabled: isStorageConfigured(),
});

/**
 * Update mutable masjid settings fields; skips write and audit when nothing changed.
 */
export const updateMasjidSettings = async (payload, actor, req = null) => {
  const settings = await MasjidSettings.getSettings();
  const changedFields = [];

  for (const field of SETTINGS_FIELDS) {
    if (payload[field] === undefined) continue;

    const currentVal = settings[field] ?? (field === 'establishedYear' ? null : '');
    const nextVal = payload[field];
    if (currentVal !== nextVal) {
      settings[field] = nextVal;
      changedFields.push(field);
    }
  }

  if (changedFields.length === 0) {
    await settings.populate('updatedBy', 'name');
    return toPublicSettings(settings);
  }

  const actorId = actor?._id || actor?.id;
  settings.updatedBy = actorId;
  await settings.save();
  await settings.populate('updatedBy', 'name');

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.SETTINGS_UPDATED,
    entityType: 'MasjidSettings',
    entityId: settings._id,
    metadata: { changedFields },
  });

  return toPublicSettings(settings);
};

/**
 * Validate magic bytes, persist StoredFile via active StorageProvider, update settings URLs,
 * clean up previous asset, and record audit entry.
 */
export const uploadSettingsImage = async (kind, file, actor, req = null) => {
  if (!file || !file.buffer) {
    throw ApiError.badRequest('Image file is required under field name "image"');
  }

  const settings = await MasjidSettings.getSettings();
  const actorId = actor?._id || actor?.id || null;
  const storedKind =
    kind === 'hero'
      ? STORED_FILE_KINDS.SETTINGS_HERO
      : STORED_FILE_KINDS.SETTINGS_PHOTO;

  const storedFile = await saveFile({
    buffer: file.buffer,
    allowedTypes: ['jpeg', 'png', 'webp'],
    maxBytes: 5 * 1024 * 1024,
    folder: 'masjid-al-noor',
    kind: storedKind,
    visibility: FILE_VISIBILITIES.PUBLIC,
    uploadedBy: actorId,
    entityType: 'MasjidSettings',
    entityId: settings._id,
  });

  const urlField = kind === 'hero' ? 'heroImageUrl' : 'photoUrl';
  const publicIdField =
    kind === 'hero' ? 'heroImagePublicId' : 'photoPublicId';
  const previousPublicId = settings.imagePublicIds?.[publicIdField] || '';

  settings[urlField] = storedFile.url;
  settings.imagePublicIds = {
    ...(settings.imagePublicIds?.toObject?.() || settings.imagePublicIds || {}),
    [publicIdField]: storedFile.key,
  };
  settings.updatedBy = actorId;

  await settings.save();
  await settings.populate('updatedBy', 'name');

  if (previousPublicId) {
    await removeFile(previousPublicId, actorId);
  }

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.SETTINGS_IMAGE_UPLOADED,
    entityType: 'MasjidSettings',
    entityId: settings._id,
    metadata: {
      kind,
      fileId: String(storedFile._id),
      key: storedFile.key,
      provider: storedFile.provider,
    },
  });

  return toPublicSettings(settings);
};

/**
 * Remove custom hero or photo image from settings and storage provider (best effort).
 */
export const deleteSettingsImage = async (kind, actor, req = null) => {
  const settings = await MasjidSettings.getSettings();
  const urlField = kind === 'hero' ? 'heroImageUrl' : 'photoUrl';
  const publicIdField =
    kind === 'hero' ? 'heroImagePublicId' : 'photoPublicId';

  const previousPublicId = settings.imagePublicIds?.[publicIdField] || '';
  const hadCustomImage = Boolean(settings[urlField] || previousPublicId);

  const actorId = actor?._id || actor?.id || null;
  settings[urlField] = '';
  settings.imagePublicIds = {
    ...(settings.imagePublicIds?.toObject?.() || settings.imagePublicIds || {}),
    [publicIdField]: '',
  };

  if (hadCustomImage) {
    settings.updatedBy = actorId;
    await settings.save();
    await removeFile(previousPublicId, actorId);

    await recordAudit({
      req,
      actor,
      action: AUDIT_ACTIONS.SETTINGS_IMAGE_REMOVED,
      entityType: 'MasjidSettings',
      entityId: settings._id,
      metadata: {
        kind,
        key: previousPublicId,
      },
    });
  }

  await settings.populate('updatedBy', 'name');
  return toPublicSettings(settings);
};
