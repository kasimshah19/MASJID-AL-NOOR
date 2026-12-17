import env from '../config/env.js';
import MasjidSettings from '../models/MasjidSettings.js';
import ApiError from '../utils/ApiError.js';
import {
  deleteCloudinaryImageBestEffort,
  uploadBufferToCloudinary,
  verifyImageMagicBytes,
} from '../utils/imageUpload.js';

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
  uploadsEnabled: env.cloudinary.isConfigured,
});

/**
 * Update mutable masjid settings fields; skips write and audit when nothing changed.
 */
export const updateMasjidSettings = async (payload, actor) => {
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

  console.info(
    `[AUDIT] ${actorId} updated masjid settings: ${changedFields.join(', ')}`
  );

  return toPublicSettings(settings);
};

/**
 * Verify magic bytes, upload image to Cloudinary, persist URL + publicId, and clean up old image.
 */
export const uploadSettingsImage = async (kind, file, actor) => {
  if (!file || !file.buffer) {
    throw ApiError.badRequest('Image file is required under field name "image"');
  }

  verifyImageMagicBytes(file.buffer);

  if (!env.cloudinary.isConfigured) {
    throw new ApiError(503, 'Image uploads are not configured on the server');
  }

  const settings = await MasjidSettings.getSettings();
  const urlField = kind === 'hero' ? 'heroImageUrl' : 'photoUrl';
  const publicIdField =
    kind === 'hero' ? 'heroImagePublicId' : 'photoPublicId';
  const previousPublicId = settings.imagePublicIds?.[publicIdField] || '';

  const uploaded = await uploadBufferToCloudinary(file.buffer, kind);

  const actorId = actor?._id || actor?.id;
  settings[urlField] = uploaded.url;
  settings.imagePublicIds = {
    ...(settings.imagePublicIds?.toObject?.() || settings.imagePublicIds || {}),
    [publicIdField]: uploaded.publicId,
  };
  settings.updatedBy = actorId;

  await settings.save();
  await settings.populate('updatedBy', 'name');

  if (previousPublicId) {
    await deleteCloudinaryImageBestEffort(previousPublicId);
  }

  console.info(`[AUDIT] ${actorId} uploaded masjid ${kind} image`);

  return toPublicSettings(settings);
};

/**
 * Remove custom hero or photo image from settings and Cloudinary (best effort).
 */
export const deleteSettingsImage = async (kind, actor) => {
  const settings = await MasjidSettings.getSettings();
  const urlField = kind === 'hero' ? 'heroImageUrl' : 'photoUrl';
  const publicIdField =
    kind === 'hero' ? 'heroImagePublicId' : 'photoPublicId';

  const previousPublicId = settings.imagePublicIds?.[publicIdField] || '';
  const hadCustomImage = Boolean(settings[urlField] || previousPublicId);

  const actorId = actor?._id || actor?.id;
  settings[urlField] = '';
  settings.imagePublicIds = {
    ...(settings.imagePublicIds?.toObject?.() || settings.imagePublicIds || {}),
    [publicIdField]: '',
  };

  if (hadCustomImage) {
    settings.updatedBy = actorId;
    await settings.save();
    await deleteCloudinaryImageBestEffort(previousPublicId);
    console.info(`[AUDIT] ${actorId} removed masjid ${kind} image`);
  }

  await settings.populate('updatedBy', 'name');
  return toPublicSettings(settings);
};
