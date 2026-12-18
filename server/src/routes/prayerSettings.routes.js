import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions.js';
import {
  protect,
  requirePasswordChangeResolved,
  requirePermission,
} from '../middleware/auth.js';
import { authenticatedWriteLimiter } from '../middleware/rateLimiters.js';
import validate from '../middleware/validate.js';
import {
  modeSwitchSchema,
  prayerSettingsPatchSchema,
  previewSettingsSchema,
  verifyPrayerSettingsSchema,
} from '../validators/prayerSettings.validator.js';
import {
  getPrayerSettings,
  patchPrayerMode,
  patchPrayerSettings,
  previewPrayerSettingsSchedule,
  verifyPrayerSettingsController,
} from '../controllers/prayerSettings.controller.js';

const router = Router();

router.get(
  '/',
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.PRAYERS_CONFIGURE),
  getPrayerSettings
);

router.patch(
  '/',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.PRAYERS_CONFIGURE),
  validate({ body: prayerSettingsPatchSchema }),
  patchPrayerSettings
);

router.post(
  '/preview',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.PRAYERS_CONFIGURE),
  validate({ body: previewSettingsSchema }),
  previewPrayerSettingsSchedule
);

router.post(
  '/verify',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.PRAYERS_VERIFY),
  validate({ body: verifyPrayerSettingsSchema }),
  verifyPrayerSettingsController
);

router.patch(
  '/mode',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.PRAYERS_CONFIGURE),
  validate({ body: modeSwitchSchema }),
  patchPrayerMode
);

export default router;
