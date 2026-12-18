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
  getPrayerTimes,
  updateAllPrayerTimes,
  updateSinglePrayerTime,
} from '../controllers/prayerTimes.controller.js';

const router = Router();

router.get('/', publicReadLimiter, getPrayerTimes);

// Concurrency policy: last write wins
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
