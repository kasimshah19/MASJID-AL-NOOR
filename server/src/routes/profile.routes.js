import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions.js';
import {
  protect,
  requirePasswordChangeResolved,
  requirePermission,
} from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import validate from '../middleware/validate.js';
import {
  changePasswordSchema,
  updateProfileSchema,
} from '../validators/profile.validator.js';
import {
  getProfile,
  patchProfile,
  patchProfilePassword,
} from '../controllers/profile.controller.js';

const router = Router();

router.use(protect, requirePasswordChangeResolved);

router.get('/', requirePermission(PERMISSIONS.DASHBOARD_VIEW), getProfile);

router.patch(
  '/',
  requirePermission(PERMISSIONS.PROFILE_EDIT_OWN),
  validate({ body: updateProfileSchema }),
  patchProfile
);

router.patch(
  '/password',
  authLimiter,
  requirePermission(PERMISSIONS.PROFILE_EDIT_OWN),
  validate({ body: changePasswordSchema }),
  patchProfilePassword
);

export default router;
