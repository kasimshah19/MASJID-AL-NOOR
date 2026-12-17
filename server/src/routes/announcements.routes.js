import { Router } from 'express';
import validate from '../middleware/validate.js';
import {
  announcementIdParamsSchema,
  listAnnouncementsQuerySchema,
} from '../validators/announcement.validator.js';
import {
  getAnnouncementById,
  getAnnouncements,
} from '../controllers/announcements.controller.js';

const router = Router();

router.get('/', validate({ query: listAnnouncementsQuerySchema }), getAnnouncements);
router.get(
  '/:id',
  validate({ params: announcementIdParamsSchema }),
  getAnnouncementById
);

export default router;
