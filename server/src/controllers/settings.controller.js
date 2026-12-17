import asyncHandler from '../utils/asyncHandler.js';
import { getMasjidSettings } from '../services/settings.service.js';

/**
 * @route   GET /api/settings
 * @desc    Get public masjid settings
 * @access  Public
 */
export const getSettings = asyncHandler(async (_req, res) => {
  const data = await getMasjidSettings();
  res.status(200).json({
    success: true,
    data,
  });
});
