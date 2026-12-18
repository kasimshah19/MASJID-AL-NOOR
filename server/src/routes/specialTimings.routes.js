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
  specialTimingBodySchema,
  specialTimingParamSchema,
} from '../validators/calendar.validator.js';
import {
  getAdminSpecialTimings,
  getPublicSpecialTimings,
  putSpecialTiming,
  removeSpecialTiming,
} from '../controllers/specialTimings.controller.js';

const router = Router();

router.get('/', publicReadLimiter, getPublicSpecialTimings);

router.get(
  '/admin',
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.SPECIAL_TIMINGS_MANAGE),
  getAdminSpecialTimings
);

router.put(
  '/:type/:hijriYear',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.SPECIAL_TIMINGS_MANAGE),
  validate({ params: specialTimingParamSchema, body: specialTimingBodySchema }),
  putSpecialTiming
);

router.delete(
  '/:type/:hijriYear',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.SPECIAL_TIMINGS_MANAGE),
  validate({ params: specialTimingParamSchema }),
  removeSpecialTiming
);

export default router;
