import asyncHandler from '../utils/asyncHandler.js';
import {
  getAllPrayerTimes,
  updateAllPrayers,
  updateOnePrayer,
} from '../services/prayerTimes.service.js';

/**
 * @route   GET /api/prayer-times
 * @desc    Get all prayer times sorted by display order and nextPrayer
 * @access  Public
 */
export const getPrayerTimes = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-cache');
  const data = await getAllPrayerTimes();
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @route   PUT /api/prayer-times
 * @desc    Bulk update all 6 prayer times
 * @access  Private (PRAYER_UPDATE)
 */
export const updateAllPrayerTimes = asyncHandler(async (req, res) => {
  const data = await updateAllPrayers(req.body.prayers, req.user._id);
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @route   PATCH /api/prayer-times/:name
 * @desc    Update a single prayer's Azaan and Jamaat times
 * @access  Private (PRAYER_UPDATE)
 */
export const updateSinglePrayerTime = asyncHandler(async (req, res) => {
  const prayer = await updateOnePrayer(
    req.params.name,
    req.body,
    req.user._id
  );
  res.status(200).json({
    success: true,
    data: { prayer },
  });
});
