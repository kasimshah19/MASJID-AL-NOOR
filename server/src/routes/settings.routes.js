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
  uploadLimiter,
} from '../middleware/rateLimiters.js';
import { uploadSingleImage } from '../middleware/upload.js';
import validate from '../middleware/validate.js';
import {
  imageKindParamsSchema,
  updateSettingsSchema,
} from '../validators/settings.validator.js';
import {
  getSettings,
  getSettingsAdminMeta,
  postSettingsImage,
  removeSettingsImage,
  updateSettings,
} from '../controllers/settings.controller.js';

const router = Router();

router.get('/', publicReadLimiter, getSettings);

router.get(
  '/admin-meta',
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  getSettingsAdminMeta
);

router.patch(
  '/',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validate({ body: updateSettingsSchema }),
  updateSettings
);

router.post(
  '/images/:kind',
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  uploadLimiter,
  authenticatedWriteLimiter,
  validate({ params: imageKindParamsSchema }),
  uploadSingleImage,
  postSettingsImage
);

router.delete(
  '/images/:kind',
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  uploadLimiter,
  authenticatedWriteLimiter,
  validate({ params: imageKindParamsSchema }),
  removeSettingsImage
);

export default router;
