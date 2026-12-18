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
  updateRolesSchema,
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
  updateUserRoles,
  updateUserStatus,
} from '../controllers/users.controller.js';

const router = Router();

// All user management routes require authentication and resolved temporary-password checks first
router.use(protect, requirePasswordChangeResolved);

router.get(
  '/',
  requirePermission(PERMISSIONS.USERS_READ),
  validate({ query: listUsersQuerySchema }),
  getUsers
);

router.get('/stats', requirePermission(PERMISSIONS.USERS_READ), getUserStats);

router.post(
  '/',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.USERS_CREATE, PERMISSIONS.USERS_ASSIGN_ROLES),
  validate({ body: createUserSchema }),
  createUser
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.USERS_READ),
  validate({ params: userIdParamsSchema }),
  getUserById
);

router.patch(
  '/:id',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.USERS_UPDATE),
  validate({ params: userIdParamsSchema, body: updateUserDetailsSchema }),
  patchUserDetails
);

router.put(
  '/:id/roles',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.USERS_ASSIGN_ROLES),
  validate({ params: userIdParamsSchema, body: updateRolesSchema }),
  updateUserRoles
);

// @deprecated Legacy single-role assignment endpoint retained for backward compatibility; use PUT /:id/roles
router.patch(
  '/:id/role',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.USERS_ASSIGN_ROLES),
  validate({ params: userIdParamsSchema, body: updateRoleSchema }),
  updateUserRole
);

router.patch(
  '/:id/status',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.USERS_DEACTIVATE),
  validate({ params: userIdParamsSchema, body: updateStatusSchema }),
  updateUserStatus
);

router.post(
  '/:id/reset-password',
  authenticatedWriteLimiter,
  requirePermission(PERMISSIONS.USERS_RESET_PASSWORD),
  validate({ params: userIdParamsSchema }),
  resetUserPassword
);

export default router;
