import asyncHandler from '../utils/asyncHandler.js';
import {
  assignUserRole,
  assignUserRoles,
  createUserByAdmin,
  findUserById,
  getUserStats as fetchUserStats,
  listUsers,
  resetUserPasswordByAdmin,
  setUserActiveStatus,
  updateUserDetails,
} from '../services/users.service.js';

/**
 * @route   GET /api/users
 * @desc    List users with pagination and filters
 * @access  Private (users.read)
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
 * @access  Private (users.read)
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
 * @access  Private (users.read)
 */
export const getUserById = asyncHandler(async (req, res) => {
  const user = await findUserById(req.params.id);
  res.status(200).json({
    success: true,
    data: { user },
  });
});

/**
 * @route   POST /api/users
 * @desc    Create a new user with a generated temporary password
 * @access  Private (users.create + users.assign_roles)
 */
export const createUser = asyncHandler(async (req, res) => {
  const result = await createUserByAdmin({
    actorId: req.user._id,
    actor: req.user,
    req,
    ...req.body,
  });

  res.setHeader('Cache-Control', 'no-store');
  res.status(201).json({
    success: true,
    data: result,
  });
});

/**
 * @route   PATCH /api/users/:id
 * @desc    Update user's name and/or phone
 * @access  Private (users.update)
 */
export const patchUserDetails = asyncHandler(async (req, res) => {
  const user = await updateUserDetails({
    actorId: req.user._id,
    actor: req.user,
    req,
    targetId: req.params.id,
    ...req.body,
  });

  res.status(200).json({
    success: true,
    data: { user },
  });
});

/**
 * @route   POST /api/users/:id/reset-password
 * @desc    Reset another user's password to a temporary password
 * @access  Private (users.reset_password)
 */
export const resetUserPassword = asyncHandler(async (req, res) => {
  const result = await resetUserPasswordByAdmin({
    actorId: req.user._id,
    actor: req.user,
    req,
    targetId: req.params.id,
  });

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    success: true,
    data: result,
  });
});

/**
 * @route   PUT /api/users/:id/roles
 * @desc    Replace a user's role keys (base MEMBER always retained)
 * @access  Private (users.assign_roles)
 */
export const updateUserRoles = asyncHandler(async (req, res) => {
  const user = await assignUserRoles({
    actorId: req.user._id,
    actor: req.user,
    req,
    targetId: req.params.id,
    roles: req.body.roles,
  });

  res.status(200).json({
    success: true,
    data: { user },
  });
});

/**
 * @route   PATCH /api/users/:id/role
 * @deprecated Legacy single-role assignment endpoint (prefer PUT /api/users/:id/roles)
 * @access  Private (users.assign_roles)
 */
export const updateUserRole = asyncHandler(async (req, res) => {
  const user = await assignUserRole({
    actorId: req.user._id,
    actor: req.user,
    req,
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
 * @access  Private (users.deactivate)
 */
export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await setUserActiveStatus({
    actorId: req.user._id,
    actor: req.user,
    req,
    targetId: req.params.id,
    isActive: req.body.isActive,
  });

  res.status(200).json({
    success: true,
    data: { user },
  });
});
