import asyncHandler from '../utils/asyncHandler.js';
import { clearAuthCookie, setAuthCookie } from '../utils/cookie.js';
import { getPermissionsForRole } from '../config/permissions.js';
import { loginUser, registerUser } from '../services/auth.service.js';

/**
 * @route   POST /api/auth/register
 * @desc    Register a new MEMBER account and set auth cookie
 * @access  Public
 */
export const register = asyncHandler(async (req, res) => {
  const { user, permissions, token } = await registerUser(req.body);
  setAuthCookie(res, token);

  res.status(201).json({
    success: true,
    data: { user, permissions },
  });
});

/**
 * @route   POST /api/auth/login
 * @desc    Log in user and set auth cookie
 * @access  Public
 */
export const login = asyncHandler(async (req, res) => {
  const { user, permissions, token } = await loginUser(req.body);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    data: { user, permissions },
  });
});

/**
 * @route   POST /api/auth/logout
 * @desc    Clear auth cookie
 * @access  Public
 */
export const logout = (_req, res) => {
  clearAuthCookie(res);

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
};

/**
 * @route   GET /api/auth/me
 * @desc    Get currently authenticated user and computed permissions
 * @access  Private
 */
export const getMe = (req, res) => {
  const user = req.user.toJSON();
  res.status(200).json({
    success: true,
    data: {
      user,
      permissions: getPermissionsForRole(user.role),
    },
  });
};
