import { AUDIT_ACTIONS } from '../config/constants.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { signToken } from '../utils/token.js';
import { recordAudit } from './audit.service.js';
import { ensureRoleCache, resolveUserAccess } from './rbac.service.js';

/**
 * Return the authenticated user's profile with multi-role summary and computed permissions.
 */
export const getOwnProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Authentication required');
  }

  const roleMap = await ensureRoleCache();
  const { roles, role, permissions } = resolveUserAccess(user, roleMap);

  return {
    ...user.toJSON(),
    roles,
    role,
    permissions,
  };
};

/**
 * Update the authenticated user's own name and/or phone (no-op returns without writing).
 */
export const updateOwnProfile = async (userId, { name, phone }, req = null) => {
  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Authentication required');
  }

  const changedFields = [];

  if (name !== undefined) {
    const trimmedName = name.trim();
    if (trimmedName !== user.name) {
      user.name = trimmedName;
      changedFields.push('name');
    }
  }

  if (phone !== undefined) {
    const nextPhone = phone.trim();
    const prevPhone = user.phone || '';
    if (nextPhone !== prevPhone) {
      user.phone = nextPhone;
      changedFields.push('phone');
    }
  }

  const roleMap = await ensureRoleCache();
  const { roles, role } = resolveUserAccess(user, roleMap);

  if (changedFields.length === 0) {
    return { ...user.toJSON(), roles, role };
  }

  await user.save();

  await recordAudit({
    req,
    actor: user,
    action: AUDIT_ACTIONS.PROFILE_UPDATED,
    entityType: 'User',
    entityId: user._id,
    metadata: { changedFields },
  });

  return { ...user.toJSON(), roles, role };
};

/**
 * Change the authenticated user's password after verifying currentPassword.
 * Clears mustChangePassword, triggers passwordChangedAt (invalidating old sessions),
 * and issues a fresh JWT so the active device stays authenticated.
 */
export const changeOwnPassword = async (
  userId,
  { currentPassword, newPassword },
  req = null
) => {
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
  const roleMap = await ensureRoleCache();
  const { roles, role } = resolveUserAccess(user, roleMap);

  await recordAudit({
    req,
    actor: user,
    action: AUDIT_ACTIONS.AUTH_PASSWORD_CHANGED,
    entityType: 'User',
    entityId: user._id,
    metadata: { mode: 'self' },
  });

  return {
    token,
    user: { ...user.toJSON(), roles, role },
  };
};
