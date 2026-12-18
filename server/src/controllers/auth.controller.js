import { AUDIT_ACTIONS } from '../config/constants.js';
import { recordAudit } from '../services/audit.service.js';
import { loginUser, registerUser } from '../services/auth.service.js';
import asyncHandler from '../utils/asyncHandler.js';
import { clearAuthCookie, setAuthCookie } from '../utils/cookie.js';

/**
 * @route   POST /api/auth/register
 * @desc    Register a new MEMBER account and set auth cookie
 * @access  Public
 */
export const register = asyncHandler(async (req, res) => {
  const { user, permissions, token } = await registerUser(req.body, req);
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
  const { user, permissions, token } = await loginUser(req.body, req);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    data: { user, permissions },
  });
});

/**
 * @route   POST /api/auth/logout
 * @desc    Clear auth cookie and record logout audit event when authenticated
 * @access  Public
 */
export const logout = asyncHandler(async (req, res) => {
  if (req.user) {
    await recordAudit({
      req,
      actor: req.user,
      action: AUDIT_ACTIONS.AUTH_LOGOUT,
      entityType: 'User',
      entityId: req.user._id,
      metadata: {},
    });
  }

  clearAuthCookie(res);

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});

/**
 * @route   GET /api/auth/me
 * @desc    Get currently authenticated user and computed union permissions
 * @access  Private
 */
export const getMe = (req, res) => {
  const baseUser = req.user.toJSON();
  const user = {
    ...baseUser,
    roles: req.user.roles,
    role: req.user.role,
  };

  res.status(200).json({
    success: true,
    data: {
      user,
      permissions: req.user.permissions || [],
    },
  });
};
