import env from '../config/env.js';
import { ROLES, USER_SORT_FIELDS } from '../config/constants.js';
import Announcement from '../models/Announcement.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { generateTemporaryPassword } from '../utils/tempPassword.js';

const SORT_FIELD_MAP = Object.freeze(
  Object.fromEntries(USER_SORT_FIELDS.map((field) => [field, field]))
);

/**
 * List users with pagination, role/status filtering, whitelisted sorting, and safe regex search.
 */
export const listUsers = async ({
  page,
  limit,
  role,
  search,
  isActive,
  sort = 'createdAt',
  order = 'desc',
}) => {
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

  const sortField = SORT_FIELD_MAP[sort] || 'createdAt';
  const sortDirection = order === 'asc' ? 1 : -1;
  const sortSpec =
    sortField === '_id'
      ? { _id: sortDirection }
      : { [sortField]: sortDirection, _id: -1 };

  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter).sort(sortSpec).skip(skip).limit(limit),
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
 * Find a single user by ID along with authored announcement count.
 */
export const findUserById = async (id) => {
  const [user, announcementsCount] = await Promise.all([
    User.findById(id),
    Announcement.countDocuments({ author: id }),
  ]);

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  return {
    ...user.toJSON(),
    announcementsCount,
  };
};

/**
 * Admin creates a new user account with a server-generated temporary password.
 */
export const createUserByAdmin = async ({ actorId, name, email, role, phone }) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail }).lean();
  if (existingUser) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const temporaryPassword = generateTemporaryPassword();

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: temporaryPassword,
    role,
    phone: phone?.trim() || '',
    mustChangePassword: true,
  });

  if (!env.isTest) {
    console.info(`[AUDIT] ${actorId} created user ${user._id} with role ${role}`);
  }

  return {
    user: user.toJSON(),
    temporaryPassword,
  };
};

/**
 * Admin updates name and/or phone of a target user (email and role are immutable here).
 */
export const updateUserDetails = async ({ actorId, targetId, name, phone }) => {
  const targetUser = await User.findById(targetId);
  if (!targetUser) {
    throw ApiError.notFound('User not found');
  }

  let changed = false;

  if (name !== undefined) {
    const trimmedName = name.trim();
    if (trimmedName !== targetUser.name) {
      targetUser.name = trimmedName;
      changed = true;
    }
  }

  if (phone !== undefined) {
    const nextPhone = phone.trim();
    const prevPhone = targetUser.phone || '';
    if (nextPhone !== prevPhone) {
      targetUser.phone = nextPhone;
      changed = true;
    }
  }

  if (!changed) {
    return targetUser.toJSON();
  }

  await targetUser.save();

  if (!env.isTest) {
    console.info(`[AUDIT] ${actorId} updated details of user ${targetId}`);
  }

  return targetUser.toJSON();
};

/**
 * Admin resets another user's password to a temporary password and invalidates all active sessions.
 */
export const resetUserPasswordByAdmin = async ({ actorId, targetId }) => {
  if (String(actorId) === String(targetId)) {
    throw ApiError.badRequest('Use the profile page to change your own password');
  }

  const targetUser = await User.findById(targetId);
  if (!targetUser) {
    throw ApiError.notFound('User not found');
  }

  const temporaryPassword = generateTemporaryPassword();
  targetUser.password = temporaryPassword;
  targetUser.mustChangePassword = true;
  // Saving non-new user with modified password automatically sets passwordChangedAt
  await targetUser.save();

  if (!env.isTest) {
    console.info(`[AUDIT] ${actorId} reset password of user ${targetId}`);
  }

  return {
    temporaryPassword,
    user: targetUser.toJSON(),
  };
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
