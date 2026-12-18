import asyncHandler from '../utils/asyncHandler.js';
import {
  createOverride,
  deleteOverride,
  listOverrides,
  updateOverride,
} from '../services/prayerOverrides.service.js';

export const getPrayerOverrides = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const result = await listOverrides(req.query);
  res.status(200).json({
    success: true,
    data: result.data,
    pagination: result.pagination,
  });
});

export const createPrayerOverride = asyncHandler(async (req, res) => {
  const result = await createOverride(req.body, req.user, req);
  res.status(201).json({
    success: true,
    data: result.override,
    warnings: result.warnings,
  });
});

export const patchPrayerOverride = asyncHandler(async (req, res) => {
  const result = await updateOverride(req.params.id, req.body, req.user, req);
  res.status(200).json({
    success: true,
    data: result.override,
    warnings: result.warnings,
  });
});

export const removePrayerOverride = asyncHandler(async (req, res) => {
  const data = await deleteOverride(req.params.id, req.user, req);
  res.status(200).json({
    success: true,
    data,
  });
});
