import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions.js';
import { protect, requirePermission } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  listUsersQuerySchema,
  updateRoleSchema,
  updateStatusSchema,
  userIdParamsSchema,
} from '../validators/user.validator.js';
import {
  getUserById,
  getUserStats,
  getUsers,
  updateUserRole,
  updateUserStatus,
} from '../controllers/users.controller.js';

const router = Router();

// All user management routes require authentication first
router.use(protect);

router.get(
  '/',
  requirePermission(PERMISSIONS.USERS_VIEW),
  validate({ query: listUsersQuerySchema }),
  getUsers
);

router.get('/stats', requirePermission(PERMISSIONS.USERS_VIEW), getUserStats);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.USERS_VIEW),
  validate({ params: userIdParamsSchema }),
  getUserById
);

router.patch(
  '/:id/role',
  requirePermission(PERMISSIONS.ROLES_ASSIGN),
  validate({ params: userIdParamsSchema, body: updateRoleSchema }),
  updateUserRole
);

router.patch(
  '/:id/status',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validate({ params: userIdParamsSchema, body: updateStatusSchema }),
  updateUserStatus
);

export default router;
