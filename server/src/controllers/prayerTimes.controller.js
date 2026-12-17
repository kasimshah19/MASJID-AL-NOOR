import asyncHandler from '../utils/asyncHandler.js';
import { getAllPrayerTimes } from '../services/prayerTimes.service.js';

/**
 * @route   GET /api/prayer-times
 * @desc    Get all prayer times sorted by display order and nextPrayer
 * @access  Public
 */
export const getPrayerTimes = asyncHandler(async (_req, res) => {
  const data = await getAllPrayerTimes();
  res.status(200).json({
    success: true,
    data,
  });
});
