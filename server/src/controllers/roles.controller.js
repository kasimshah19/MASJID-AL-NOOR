import { getPermissionsGroupedByResource } from '../config/permissions.js';
import { listRolesWithUserCounts } from '../services/rbac.service.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * @route   GET /api/roles
 * @desc    List all RBAC roles with permissions and user counts
 * @access  Private (roles.read)
 */
export const getRoles = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const roles = await listRolesWithUserCounts();
  res.status(200).json({
    success: true,
    data: roles,
  });
});

/**
 * @route   GET /api/roles/permissions
 * @desc    Return canonical permission catalog grouped by resource
 * @access  Private (roles.read)
 */
export const getPermissionCatalog = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.status(200).json({
    success: true,
    data: getPermissionsGroupedByResource(),
  });
});
