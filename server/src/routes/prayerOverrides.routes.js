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
  createOverrideSchema,
  listOverridesQuerySchema,
  overrideIdParamSchema,
  updateOverrideSchema,
} from '../validators/prayerOverride.validator.js';
import {
  createPrayerOverride,
  getPrayerOverrides,
  patchPrayerOverride,
  removePrayerOverride,
} from '../controllers/prayerOverrides.controller.js';

const router = Router();

router.use(
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.PRAYERS_UPDATE)
);

router.get(
  '/',
  validate({ query: listOverridesQuerySchema }),
  getPrayerOverrides
);

router.post(
  '/',
  authenticatedWriteLimiter,
  validate({ body: createOverrideSchema }),
  createPrayerOverride
);

router.patch(
  '/:id',
  authenticatedWriteLimiter,
  validate({ params: overrideIdParamSchema, body: updateOverrideSchema }),
  patchPrayerOverride
);

router.delete(
  '/:id',
  authenticatedWriteLimiter,
  validate({ params: overrideIdParamSchema }),
  removePrayerOverride
);

export default router;
