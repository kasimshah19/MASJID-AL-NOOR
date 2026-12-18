import asyncHandler from '../utils/asyncHandler.js';
import {
  deleteSettingsImage,
  getAdminSettingsMeta,
  getMasjidSettings,
  updateMasjidSettings,
  uploadSettingsImage,
} from '../services/settings.service.js';

/**
 * @route   GET /api/settings
 * @desc    Get public masjid settings
 * @access  Public
 */
export const getSettings = asyncHandler(async (_req, res) => {
  const data = await getMasjidSettings();
  res.set('Cache-Control', 'public, max-age=60');
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @route   GET /api/settings/admin-meta
 * @desc    Check upload configuration availability for dashboard UI
 * @access  Private (settings.manage)
 */
export const getSettingsAdminMeta = asyncHandler(async (_req, res) => {
  const data = getAdminSettingsMeta();
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @route   PATCH /api/settings
 * @desc    Update masjid settings (Admin only)
 * @access  Private (settings.manage)
 */
export const updateSettings = asyncHandler(async (req, res) => {
  const data = await updateMasjidSettings(req.body, req.user, req);
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @route   POST /api/settings/images/:kind
 * @desc    Upload hero or masjid photo image
 * @access  Private (settings.manage)
 */
export const postSettingsImage = asyncHandler(async (req, res) => {
  const data = await uploadSettingsImage(req.params.kind, req.file, req.user, req);
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @route   DELETE /api/settings/images/:kind
 * @desc    Remove custom hero or masjid photo image
 * @access  Private (settings.manage)
 */
export const removeSettingsImage = asyncHandler(async (req, res) => {
  const data = await deleteSettingsImage(req.params.kind, req.user, req);
  res.status(200).json({
    success: true,
    data,
  });
});
