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
  confirmationBodySchema,
  hijriCalendarQuerySchema,
  hijriConfirmationParamSchema,
} from '../validators/calendar.validator.js';
import {
  deleteCalendarConfirmation,
  getCalendarConfirmations,
  getHijriCalendar,
  getHijriToday,
  putCalendarConfirmation,
} from '../controllers/calendar.controller.js';

const router = Router();

router.get(
  '/hijri',
  publicReadLimiter,
  validate({ query: hijriCalendarQuerySchema }),
  getHijriCalendar
);

router.get('/hijri/today', publicReadLimiter, getHijriToday);

router.get(
  '/confirmations',
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.CALENDAR_CONFIRM_DATES),
  getCalendarConfirmations
);

router.put(
  '/confirmations/:hijriYear/:hijriMonth',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.CALENDAR_CONFIRM_DATES),
  validate({ params: hijriConfirmationParamSchema, body: confirmationBodySchema }),
  putCalendarConfirmation
);

router.delete(
  '/confirmations/:hijriYear/:hijriMonth',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.CALENDAR_CONFIRM_DATES),
  validate({ params: hijriConfirmationParamSchema }),
  deleteCalendarConfirmation
);

export default router;
