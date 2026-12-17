import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import env from '../config/env.js';
import { PERMISSIONS } from '../config/permissions.js';
import { protect, requirePasswordChangeResolved, requirePermission } from '../middleware/auth.js';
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

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.uploadRateLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many image upload requests. Please try again later.',
  },
});

router.get('/', getSettings);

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
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validate({ body: updateSettingsSchema }),
  updateSettings
);

router.post(
  '/images/:kind',
  uploadLimiter,
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validate({ params: imageKindParamsSchema }),
  uploadSingleImage,
  postSettingsImage
);

router.delete(
  '/images/:kind',
  uploadLimiter,
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validate({ params: imageKindParamsSchema }),
  removeSettingsImage
);

export default router;
