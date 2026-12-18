import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions.js';
import {
  optionalAuth,
  protect,
  requireAccess,
  requireAnyPermission,
  requirePasswordChangeResolved,
  requirePermission,
} from '../middleware/auth.js';
import {
  authenticatedWriteLimiter,
  publicReadLimiter,
} from '../middleware/rateLimiters.js';
import validate from '../middleware/validate.js';
import { paginationQuerySchema } from '../validators/common.validator.js';
import {
  announcementIdParamsSchema,
  createAnnouncementSchema,
  listAnnouncementsQuerySchema,
  updateAnnouncementSchema,
} from '../validators/announcement.validator.js';
import { loadActiveAnnouncement } from '../services/announcements.service.js';
import {
  createAnnouncement,
  deleteAnnouncement,
  getAnnouncementById,
  getAnnouncements,
  getDeletedAnnouncements,
  restoreAnnouncement,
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

// Registered before "/:id" so "/trash" is never captured by the ObjectId param route
router.get(
  '/trash',
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.ANNOUNCEMENTS_RESTORE),
  validate({ query: paginationQuerySchema }),
  getDeletedAnnouncements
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
  requirePermission(PERMISSIONS.ANNOUNCEMENTS_CREATE),
  validate({ body: createAnnouncementSchema }),
  createAnnouncement
);

router.patch(
  '/:id',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requireAnyPermission(
    PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN,
    PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY
  ),
  validate({ params: announcementIdParamsSchema, body: updateAnnouncementSchema }),
  requireAccess({
    any: PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY,
    own: PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN,
    policy: 'announcement',
    load: (req) => loadActiveAnnouncement(req.params.id),
  }),
  updateAnnouncement
);

router.post(
  '/:id/restore',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.ANNOUNCEMENTS_RESTORE),
  validate({ params: announcementIdParamsSchema }),
  restoreAnnouncement
);

router.delete(
  '/:id',
  protect,
  requirePasswordChangeResolved,
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.ANNOUNCEMENTS_DELETE_ANY),
  validate({ params: announcementIdParamsSchema }),
  deleteAnnouncement
);

export default router;
