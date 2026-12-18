import asyncHandler from '../utils/asyncHandler.js';
import {
  getAdminPrayerSettings,
  previewPrayerSettings,
  switchPrayerMode,
  updatePrayerSettings,
  verifyPrayerSettings,
} from '../services/prayerSettings.service.js';

export const getPrayerSettings = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const data = await getAdminPrayerSettings();
  res.status(200).json({ success: true, data });
});

export const patchPrayerSettings = asyncHandler(async (req, res) => {
  const result = await updatePrayerSettings(req.body, req.user, req);
  res.status(200).json({
    success: true,
    data: result.settings,
    warnings: result.warnings,
    verificationInvalidated: result.verificationInvalidated,
  });
});

export const previewPrayerSettingsSchedule = asyncHandler(async (req, res) => {
  const data = await previewPrayerSettings(req.body);
  res.status(200).json({
    success: true,
    data,
  });
});

export const verifyPrayerSettingsController = asyncHandler(async (req, res) => {
  const result = await verifyPrayerSettings(req.body, req.user, req);
  res.status(200).json({
    success: true,
    data: result.settings,
  });
});

export const patchPrayerMode = asyncHandler(async (req, res) => {
  const result = await switchPrayerMode(req.body.mode, req.user, req);
  res.status(200).json({
    success: true,
    data: result.settings,
  });
});
