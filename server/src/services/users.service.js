import env from '../config/env.js';
import { ROLES } from '../config/constants.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * List users with pagination, role/status filtering, and safe regex search.
 */
export const listUsers = async ({ page, limit, role, search, isActive }) => {
  const filter = {};

  if (role) {
    filter.role = role;
  }

  if (typeof isActive === 'boolean') {
    filter.isActive = isActive;
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: safeRegex }, { email: safeRegex }];
  }

  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    items: users.map((u) => u.toJSON()),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/**
 * Get user counts grouped by role for the admin overview.
 */
export const getUserStats = async () => {
  const [total, admins, imams, members] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: ROLES.ADMIN }),
    User.countDocuments({ role: ROLES.IMAM }),
    User.countDocuments({ role: ROLES.MEMBER }),
  ]);

  return { total, admins, imams, members };
};

/**
 * Find a single user by ID.
 */
export const findUserById = async (id) => {
  const user = await User.findById(id);
  if (!user) {
    throw ApiError.notFound('User not found');
  }
  return user.toJSON();
};

/**
 * Assign a new role to a target user while enforcing self-lockout and last-admin guards.
 */
export const assignUserRole = async ({ actorId, targetId, role }) => {
  if (String(actorId) === String(targetId)) {
    throw ApiError.badRequest('You cannot change your own role');
  }

  const targetUser = await User.findById(targetId);
  if (!targetUser) {
    throw ApiError.notFound('User not found');
  }

  if (targetUser.role === role) {
    return targetUser.toJSON();
  }

  if (targetUser.role === ROLES.ADMIN && role !== ROLES.ADMIN) {
    const totalAdmins = await User.countDocuments({ role: ROLES.ADMIN });
    if (totalAdmins <= 1) {
      throw ApiError.badRequest('At least one admin must remain');
    }
    if (targetUser.isActive) {
      const activeAdmins = await User.countDocuments({
        role: ROLES.ADMIN,
        isActive: true,
      });
      if (activeAdmins <= 1) {
        throw ApiError.badRequest('At least one admin must remain');
      }
    }
  }

  const previousRole = targetUser.role;
  targetUser.role = role;
  await targetUser.save();

  if (!env.isTest) {
    console.info(
      `[AUDIT] ${actorId} changed role of ${targetId} from ${previousRole} to ${role}`
    );
  }

  return targetUser.toJSON();
};

/**
 * Activate or deactivate a target user while preventing self-deactivation and last-admin lockout.
 */
export const setUserActiveStatus = async ({ actorId, targetId, isActive }) => {
  if (String(actorId) === String(targetId) && isActive === false) {
    throw ApiError.badRequest('You cannot deactivate your own account');
  }

  const targetUser = await User.findById(targetId);
  if (!targetUser) {
    throw ApiError.notFound('User not found');
  }

  if (targetUser.isActive === isActive) {
    return targetUser.toJSON();
  }

  if (targetUser.role === ROLES.ADMIN && isActive === false) {
    const activeAdmins = await User.countDocuments({
      role: ROLES.ADMIN,
      isActive: true,
    });
    if (activeAdmins <= 1) {
      throw ApiError.badRequest('At least one active admin must remain');
    }
  }

  const previousStatus = targetUser.isActive;
  targetUser.isActive = isActive;
  await targetUser.save();

  if (!env.isTest) {
    console.info(
      `[AUDIT] ${actorId} changed status of ${targetId} from ${previousStatus} to ${isActive}`
    );
  }

  return targetUser.toJSON();
};
