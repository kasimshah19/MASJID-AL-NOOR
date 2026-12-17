import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions.js';
import {
  optionalAuth,
  protect,
  requirePasswordChangeResolved,
  requirePermission,
} from '../middleware/auth.js';
import { authenticatedWriteLimiter, publicReadLimiter } from '../middleware/rateLimiters.js';
import validate from '../middleware/validate.js';
import {
  announcementIdParamsSchema,
  createAnnouncementSchema,
  listAnnouncementsQuerySchema,
  updateAnnouncementSchema,
} from '../validators/announcement.validator.js';
import {
  createAnnouncement,
  deleteAnnouncement,
  getAnnouncementById,
  getAnnouncements,
  updateAnnouncement,
} from '../controllers/announcements.controller.js';

const router = Router();

router.get(
  '/',
  publicReadLimiter,
  optionalAuth,
  validate({ query: listAnnouncementsQuerySchema }),
  getAnnouncements
);

router.get(
  '/:id',
  publicReadLimiter,
  validate({ params: announcementIdParamsSchema }),
  getAnnouncementById
);

router.post(
  '/',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.ANNOUNCEMENT_CREATE),
  validate({ body: createAnnouncementSchema }),
  createAnnouncement
);

router.patch(
  '/:id',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.ANNOUNCEMENT_EDIT_OWN),
  validate({ params: announcementIdParamsSchema, body: updateAnnouncementSchema }),
  updateAnnouncement
);

router.delete(
  '/:id',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.ANNOUNCEMENT_DELETE_ANY),
  validate({ params: announcementIdParamsSchema }),
  deleteAnnouncement
);

export default router;
