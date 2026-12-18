import asyncHandler from '../utils/asyncHandler.js';
import { sendJsonWithEtag } from '../utils/etag.js';
import {
  getAllPrayerTimes,
  getScheduleForDate,
  getScheduleForMonth,
  updateAllPrayers,
  updateOnePrayer,
} from '../services/prayerTimes.service.js';

/**
 * @route   GET /api/prayer-times
 * @desc    Get all prayer times sorted by display order and nextPrayer
 * @access  Public
 */
export const getPrayerTimes = asyncHandler(async (req, res) => {
  const data = await getAllPrayerTimes();
  const etagSource = {
    ...data,
    serverTime: null,
    nextPrayer: data.nextPrayer
      ? {
          name: data.nextPrayer.name,
          azaanTime: data.nextPrayer.azaanTime,
          jamaatTime: data.nextPrayer.jamaatTime,
          isTomorrow: data.nextPrayer.isTomorrow,
        }
      : null,
  };
  return sendJsonWithEtag(req, res, { success: true, data }, etagSource);
});

/**
 * @route   GET /api/prayer-times/schedule
 * @desc    Get resolved schedule for a single YYYY-MM-DD date
 * @access  Public
 */
export const getPrayerScheduleDay = asyncHandler(async (req, res) => {
  const data = await getScheduleForDate(req.query.date || null);
  return sendJsonWithEtag(req, res, { success: true, data });
});

/**
 * @route   GET /api/prayer-times/schedule/month
 * @desc    Get all resolved days for a Gregorian month
 * @access  Public
 */
export const getPrayerScheduleMonth = asyncHandler(async (req, res) => {
  const data = await getScheduleForMonth(
    req.query.year || null,
    req.query.month || null
  );
  return sendJsonWithEtag(req, res, { success: true, data });
});

/**
 * @route   PUT /api/prayer-times
 * @desc    Bulk update all 6 prayer times (MANUAL mode only)
 * @access  Private (prayers.update)
 */
export const updateAllPrayerTimes = asyncHandler(async (req, res) => {
  const result = await updateAllPrayers(req.body.prayers, req.user, req);
  const { warnings = [], ...data } = result;
  res.status(200).json({
    success: true,
    data,
    warnings,
  });
});

/**
 * @route   PATCH /api/prayer-times/:name
 * @desc    Update a single prayer's Azaan and Jamaat times (JUMMAH also supports khutbahTime)
 * @access  Private (prayers.update)
 */
export const updateSinglePrayerTime = asyncHandler(async (req, res) => {
  const { prayer, warnings = [] } = await updateOnePrayer(
    req.params.name,
    req.body,
    req.user,
    req
  );
  res.status(200).json({
    success: true,
    data: { prayer },
    warnings,
  });
});
