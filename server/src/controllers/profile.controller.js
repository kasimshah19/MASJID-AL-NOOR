import asyncHandler from '../utils/asyncHandler.js';
import { setAuthCookie } from '../utils/cookie.js';
import {
  changeOwnPassword,
  getOwnProfile,
  updateOwnProfile,
} from '../services/profile.service.js';

/**
 * @route   GET /api/profile
 * @desc    Get own account profile with roles and permissions
 * @access  Private (dashboard.view)
 */
export const getProfile = asyncHandler(async (req, res) => {
  const user = await getOwnProfile(req.user._id);
  res.status(200).json({
    success: true,
    data: { user },
  });
});

/**
 * @route   PATCH /api/profile
 * @desc    Update own name or phone
 * @access  Private (profile.update_own)
 */
export const patchProfile = asyncHandler(async (req, res) => {
  const user = await updateOwnProfile(req.user._id, req.body, req);
  res.status(200).json({
    success: true,
    data: { user },
  });
});

/**
 * @route   PATCH /api/profile/password
 * @desc    Change own password, clear temporary-password flag, and re-issue auth cookie
 * @access  Private (profile.update_own)
 */
export const patchProfilePassword = asyncHandler(async (req, res) => {
  const { token, user } = await changeOwnPassword(req.user._id, req.body, req);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    message: 'Password updated',
    data: { user },
  });
});
