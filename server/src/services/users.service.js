import {
  AUDIT_ACTIONS,
  ROLES,
  USER_SORT_FIELDS,
} from '../config/constants.js';
import { hasRole, normalizeRoleKeys } from '../lib/access.js';
import Announcement from '../models/Announcement.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { generateTemporaryPassword } from '../utils/tempPassword.js';
import { recordAudit } from './audit.service.js';
import {
  assertValidRoleKeysExist,
  ensureRoleCache,
  resolveUserAccess,
} from './rbac.service.js';

const SORT_FIELD_MAP = Object.freeze(
  Object.fromEntries(USER_SORT_FIELDS.map((field) => [field, field]))
);

const buildRolePresenceFilter = (roleKey) => ({
  $or: [
    { roles: roleKey },
    { roles: { $exists: false }, role: roleKey },
  ],
});

const serializeUserWithRoles = (userDoc, roleMap) => {
  const { roles, role } = resolveUserAccess(userDoc, roleMap);
  const plain = typeof userDoc.toJSON === 'function' ? userDoc.toJSON() : { ...userDoc };
  return {
    ...plain,
    roles,
    role,
  };
};

const normalizeRequestedRoles = async (rawRoles) => {
  const normalized = normalizeRoleKeys(rawRoles);
  if (normalized.length > 0) {
    const check = await assertValidRoleKeysExist(normalized);
    if (!check.valid) {
      throw ApiError.badRequest(
        `Invalid role key(s): ${check.missing.join(', ')}`
      );
    }
  }
  if (!normalized.includes(ROLES.MEMBER)) {
    normalized.push(ROLES.MEMBER);
  }
  return normalized;
};

const sameRoleSets = (a = [], b = []) => {
  const setA = new Set(a);
  const setB = new Set(b);
  if (setA.size !== setB.size) return false;
  for (const key of setA) {
    if (!setB.has(key)) return false;
  }
  return true;
};

/**
 * List users with pagination, multi-role/status filtering, whitelisted sorting, and safe regex search.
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
  const andConditions = [];

  if (role) {
    andConditions.push(buildRolePresenceFilter(role));
  }

  if (typeof isActive === 'boolean') {
    andConditions.push({ isActive });
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    andConditions.push({ $or: [{ name: safeRegex }, { email: safeRegex }] });
  }

  const filter = andConditions.length > 0 ? { $and: andConditions } : {};

  const sortField = SORT_FIELD_MAP[sort] || 'createdAt';
  const sortDirection = order === 'asc' ? 1 : -1;
  const sortSpec =
    sortField === '_id'
      ? { _id: sortDirection }
      : { [sortField]: sortDirection, _id: -1 };

  const skip = (page - 1) * limit;

  const [users, total, roleMap] = await Promise.all([
    User.find(filter).sort(sortSpec).skip(skip).limit(limit),
    User.countDocuments(filter),
    ensureRoleCache(),
  ]);

  return {
    items: users.map((u) => serializeUserWithRoles(u, roleMap)),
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
    User.countDocuments(buildRolePresenceFilter(ROLES.ADMIN)),
    User.countDocuments(buildRolePresenceFilter(ROLES.IMAM)),
    User.countDocuments(buildRolePresenceFilter(ROLES.MEMBER)),
  ]);

  return { total, admins, imams, members };
};

/**
 * Find a single user by ID along with active authored announcement count.
 */
export const findUserById = async (id) => {
  const [user, announcementsCount, roleMap] = await Promise.all([
    User.findById(id),
    Announcement.countDocuments({ author: id }),
    ensureRoleCache(),
  ]);

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  return {
    ...serializeUserWithRoles(user, roleMap),
    announcementsCount,
  };
};

/**
 * Admin creates a new user account with a server-generated temporary password.
 */
export const createUserByAdmin = async ({
  actorId,
  actor = null,
  req = null,
  name,
  email,
  roles,
  role,
  phone,
}) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail }).lean();
  if (existingUser) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const rawRoles = Array.isArray(roles)
    ? roles
    : role
      ? [role]
      : [ROLES.MEMBER];

  const effectiveRoles = await normalizeRequestedRoles(rawRoles);
  const temporaryPassword = generateTemporaryPassword();

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: temporaryPassword,
    roles: effectiveRoles,
    phone: phone?.trim() || '',
    mustChangePassword: true,
  });

  const roleMap = await ensureRoleCache();
  const serialized = serializeUserWithRoles(user, roleMap);

  await recordAudit({
    req,
    actor: actor || { _id: actorId },
    action: AUDIT_ACTIONS.USERS_CREATED,
    entityType: 'User',
    entityId: user._id,
    metadata: { assignedRoles: serialized.roles },
  });

  return {
    user: serialized,
    temporaryPassword,
  };
};

/**
 * Admin updates name and/or phone of a target user (email and roles are immutable here).
 */
export const updateUserDetails = async ({
  actorId,
  actor = null,
  req = null,
  targetId,
  name,
  phone,
}) => {
  const targetUser = await User.findById(targetId);
  if (!targetUser) {
    throw ApiError.notFound('User not found');
  }

  const changedFields = [];

  if (name !== undefined) {
    const trimmedName = name.trim();
    if (trimmedName !== targetUser.name) {
      targetUser.name = trimmedName;
      changedFields.push('name');
    }
  }

  if (phone !== undefined) {
    const nextPhone = phone.trim();
    const prevPhone = targetUser.phone || '';
    if (nextPhone !== prevPhone) {
      targetUser.phone = nextPhone;
      changedFields.push('phone');
    }
  }

  const roleMap = await ensureRoleCache();

  if (changedFields.length === 0) {
    return serializeUserWithRoles(targetUser, roleMap);
  }

  await targetUser.save();

  await recordAudit({
    req,
    actor: actor || { _id: actorId },
    action: AUDIT_ACTIONS.USERS_UPDATED,
    entityType: 'User',
    entityId: targetId,
    metadata: { changedFields },
  });

  return serializeUserWithRoles(targetUser, roleMap);
};

/**
 * Admin resets another user's password to a temporary password and invalidates all active sessions.
 */
export const resetUserPasswordByAdmin = async ({
  actorId,
  actor = null,
  req = null,
  targetId,
}) => {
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
  await targetUser.save();

  const roleMap = await ensureRoleCache();

  await recordAudit({
    req,
    actor: actor || { _id: actorId },
    action: AUDIT_ACTIONS.USERS_PASSWORD_RESET,
    entityType: 'User',
    entityId: targetId,
    metadata: { forcedChange: true },
  });

  return {
    temporaryPassword,
    user: serializeUserWithRoles(targetUser, roleMap),
  };
};

/**
 * Assign a full role array to a target user while guaranteeing MEMBER remains
 * and protecting self-lockout and the last active ADMIN.
 */
export const assignUserRoles = async ({
  actorId,
  actor = null,
  req = null,
  targetId,
  roles,
}) => {
  if (String(actorId) === String(targetId)) {
    throw ApiError.badRequest('You cannot change your own role');
  }

  const targetUser = await User.findById(targetId);
  if (!targetUser) {
    throw ApiError.notFound('User not found');
  }

  const nextRoles = await normalizeRequestedRoles(roles);
  const roleMap = await ensureRoleCache();
  const currentRoles = resolveUserAccess(targetUser, roleMap).roles;

  if (sameRoleSets(currentRoles, nextRoles)) {
    return serializeUserWithRoles(targetUser, roleMap);
  }

  const wasAdmin = hasRole(currentRoles, ROLES.ADMIN);
  const willBeAdmin = nextRoles.includes(ROLES.ADMIN);

  if (wasAdmin && !willBeAdmin) {
    const totalAdmins = await User.countDocuments(
      buildRolePresenceFilter(ROLES.ADMIN)
    );
    if (totalAdmins <= 1) {
      throw ApiError.badRequest('At least one admin must remain');
    }

    if (targetUser.isActive) {
      const activeAdmins = await User.countDocuments({
        ...buildRolePresenceFilter(ROLES.ADMIN),
        isActive: true,
      });
      if (activeAdmins <= 1) {
        throw ApiError.badRequest('At least one admin must remain');
      }
    }
  }

  targetUser.roles = nextRoles;
  await targetUser.save();

  const updated = serializeUserWithRoles(targetUser, roleMap);

  await recordAudit({
    req,
    actor: actor || { _id: actorId },
    action: AUDIT_ACTIONS.USERS_ROLES_CHANGED,
    entityType: 'User',
    entityId: targetId,
    metadata: {
      before: currentRoles,
      after: updated.roles,
    },
  });

  return updated;
};

/**
 * @deprecated Replace privileged roles with a single `[role]` while retaining base MEMBER.
 */
export const assignUserRole = async ({
  actorId,
  actor = null,
  req = null,
  targetId,
  role,
}) => {
  const nextRoles = role === ROLES.MEMBER ? [ROLES.MEMBER] : [role, ROLES.MEMBER];
  return assignUserRoles({
    actorId,
    actor,
    req,
    targetId,
    roles: nextRoles,
  });
};

/**
 * Activate or deactivate a target user while preventing self-deactivation and last-admin lockout.
 */
export const setUserActiveStatus = async ({
  actorId,
  actor = null,
  req = null,
  targetId,
  isActive,
}) => {
  if (String(actorId) === String(targetId) && isActive === false) {
    throw ApiError.badRequest('You cannot deactivate your own account');
  }

  const targetUser = await User.findById(targetId);
  if (!targetUser) {
    throw ApiError.notFound('User not found');
  }

  const roleMap = await ensureRoleCache();

  if (targetUser.isActive === isActive) {
    return serializeUserWithRoles(targetUser, roleMap);
  }

  const targetAccess = resolveUserAccess(targetUser, roleMap);
  if (targetAccess.roles.includes(ROLES.ADMIN) && isActive === false) {
    const activeAdmins = await User.countDocuments({
      ...buildRolePresenceFilter(ROLES.ADMIN),
      isActive: true,
    });
    if (activeAdmins <= 1) {
      throw ApiError.badRequest('At least one active admin must remain');
    }
  }

  const previousStatus = targetUser.isActive;
  targetUser.isActive = isActive;
  await targetUser.save();

  await recordAudit({
    req,
    actor: actor || { _id: actorId },
    action: AUDIT_ACTIONS.USERS_STATUS_CHANGED,
    entityType: 'User',
    entityId: targetId,
    metadata: {
      before: previousStatus,
      after: isActive,
    },
  });

  return serializeUserWithRoles(targetUser, roleMap);
};
