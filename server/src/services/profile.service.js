import env from '../config/env.js';
import { getPermissionsForRole } from '../config/permissions.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { signToken } from '../utils/token.js';

/**
 * Return the authenticated user's profile with computed permissions.
 */
export const getOwnProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Authentication required');
  }

  const safeUser = user.toJSON();
  return {
    ...safeUser,
    permissions: getPermissionsForRole(safeUser.role),
  };
};

/**
 * Update the authenticated user's own name and/or phone (no-op returns without writing).
 */
export const updateOwnProfile = async (userId, { name, phone }) => {
  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Authentication required');
  }

  let changed = false;

  if (name !== undefined) {
    const trimmedName = name.trim();
    if (trimmedName !== user.name) {
      user.name = trimmedName;
      changed = true;
    }
  }

  if (phone !== undefined) {
    const nextPhone = phone.trim();
    const prevPhone = user.phone || '';
    if (nextPhone !== prevPhone) {
      user.phone = nextPhone;
      changed = true;
    }
  }

  if (!changed) {
    return user.toJSON();
  }

  await user.save();

  if (!env.isTest) {
    console.info(`[AUDIT] ${userId} updated own profile`);
  }

  return user.toJSON();
};

/**
 * Change the authenticated user's password after verifying currentPassword.
 * Clears mustChangePassword, triggers passwordChangedAt (invalidating old sessions),
 * and issues a fresh JWT so the active device stays authenticated.
 */
export const changeOwnPassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+password');
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Authentication required');
  }

  const matches = await user.comparePassword(currentPassword);
  if (!matches) {
    // Return 400 with field error instead of 401 so active session isn't globally logged out
    throw ApiError.badRequest('Validation failed', [
      { field: 'currentPassword', message: 'Current password is incorrect' },
    ]);
  }

  user.password = newPassword;
  user.mustChangePassword = false;
  await user.save();

  const token = signToken(user._id);

  if (!env.isTest) {
    console.info(`[AUDIT] ${userId} changed own password`);
  }

  return {
    token,
    user: user.toJSON(),
  };
};
