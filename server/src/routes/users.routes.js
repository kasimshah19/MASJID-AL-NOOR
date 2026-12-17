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
  createUserSchema,
  listUsersQuerySchema,
  updateRoleSchema,
  updateStatusSchema,
  updateUserDetailsSchema,
  userIdParamsSchema,
} from '../validators/user.validator.js';
import {
  createUser,
  getUserById,
  getUserStats,
  getUsers,
  patchUserDetails,
  resetUserPassword,
  updateUserRole,
  updateUserStatus,
} from '../controllers/users.controller.js';

const router = Router();

// All user management routes require authentication and resolved temporary-password checks first
router.use(protect, requirePasswordChangeResolved);

router.get(
  '/',
  requirePermission(PERMISSIONS.USERS_VIEW),
  validate({ query: listUsersQuerySchema }),
  getUsers
);

router.get('/stats', requirePermission(PERMISSIONS.USERS_VIEW), getUserStats);

router.post(
  '/',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.USERS_MANAGE, PERMISSIONS.ROLES_ASSIGN),
  validate({ body: createUserSchema }),
  createUser
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.USERS_VIEW),
  validate({ params: userIdParamsSchema }),
  getUserById
);

router.patch(
  '/:id',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validate({ params: userIdParamsSchema, body: updateUserDetailsSchema }),
  patchUserDetails
);

router.patch(
  '/:id/role',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.ROLES_ASSIGN),
  validate({ params: userIdParamsSchema, body: updateRoleSchema }),
  updateUserRole
);

router.patch(
  '/:id/status',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validate({ params: userIdParamsSchema, body: updateStatusSchema }),
  updateUserStatus
);

router.post(
  '/:id/reset-password',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validate({ params: userIdParamsSchema }),
  resetUserPassword
);

export default router;
