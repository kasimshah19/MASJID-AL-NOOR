import asyncHandler from '../utils/asyncHandler.js';
import {
  assignUserRole,
  findUserById,
  getUserStats as fetchUserStats,
  listUsers,
  setUserActiveStatus,
} from '../services/users.service.js';

/**
 * @route   GET /api/users
 * @desc    List users with pagination and filters
 * @access  Private (USERS_VIEW)
 */
export const getUsers = asyncHandler(async (req, res) => {
  const { items, pagination } = await listUsers(req.query);
  res.status(200).json({
    success: true,
    data: items,
    pagination,
  });
});

/**
 * @route   GET /api/users/stats
 * @desc    Get user counts by role
 * @access  Private (USERS_VIEW)
 */
export const getUserStats = asyncHandler(async (_req, res) => {
  const data = await fetchUserStats();
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @route   GET /api/users/:id
 * @desc    Get user by ID
 * @access  Private (USERS_VIEW)
 */
export const getUserById = asyncHandler(async (req, res) => {
  const user = await findUserById(req.params.id);
  res.status(200).json({
    success: true,
    data: { user },
  });
});

/**
 * @route   PATCH /api/users/:id/role
 * @desc    Assign a role to a user
 * @access  Private (ROLES_ASSIGN)
 */
export const updateUserRole = asyncHandler(async (req, res) => {
  const user = await assignUserRole({
    actorId: req.user._id,
    targetId: req.params.id,
    role: req.body.role,
  });

  res.status(200).json({
    success: true,
    data: { user },
  });
});

/**
 * @route   PATCH /api/users/:id/status
 * @desc    Activate or deactivate a user
 * @access  Private (USERS_MANAGE)
 */
export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await setUserActiveStatus({
    actorId: req.user._id,
    targetId: req.params.id,
    isActive: req.body.isActive,
  });

  res.status(200).json({
    success: true,
    data: { user },
  });
});
