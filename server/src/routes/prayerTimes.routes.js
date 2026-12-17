import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions.js';
import { protect, requirePasswordChangeResolved, requirePermission } from '../middleware/auth.js';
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

router.get('/', getPrayerTimes);

// Concurrency policy: last write wins
router.put(
  '/',
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.PRAYER_UPDATE),
  validate({ body: bulkUpdatePrayerTimesSchema }),
  updateAllPrayerTimes
);

router.patch(
  '/:name',
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.PRAYER_UPDATE),
  validate({ params: prayerNameParamSchema, body: updatePrayerTimeSchema }),
  updateSinglePrayerTime
);

export default router;
