import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions.js';
import {
  protect,
  requirePasswordChangeResolved,
  requirePermission,
} from '../middleware/auth.js';
import {
  authenticatedWriteLimiter,
  publicReadLimiter,
} from '../middleware/rateLimiters.js';
import validate from '../middleware/validate.js';
import {
  bulkUpdatePrayerTimesSchema,
  prayerNameParamSchema,
  updatePrayerTimeSchema,
} from '../validators/prayerTime.validator.js';
import {
  scheduleDateQuerySchema,
  scheduleMonthQuerySchema,
} from '../validators/calendar.validator.js';
import {
  getPrayerScheduleDay,
  getPrayerScheduleMonth,
  getPrayerTimes,
  updateAllPrayerTimes,
  updateSinglePrayerTime,
} from '../controllers/prayerTimes.controller.js';

const router = Router();

router.get('/', publicReadLimiter, getPrayerTimes);

router.get(
  '/schedule',
  publicReadLimiter,
  validate({ query: scheduleDateQuerySchema }),
  getPrayerScheduleDay
);

router.get(
  '/schedule/month',
  publicReadLimiter,
  validate({ query: scheduleMonthQuerySchema }),
  getPrayerScheduleMonth
);

// Concurrency policy: last write wins (blocked in AUTO mode except JUMMAH)
router.put(
  '/',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.PRAYERS_UPDATE),
  validate({ body: bulkUpdatePrayerTimesSchema }),
  updateAllPrayerTimes
);

router.patch(
  '/:name',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.PRAYERS_UPDATE),
  validate({ params: prayerNameParamSchema, body: updatePrayerTimeSchema }),
  updateSinglePrayerTime
);

export default router;
