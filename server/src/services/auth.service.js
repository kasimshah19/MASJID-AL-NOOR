import bcrypt from 'bcryptjs';
import { AUDIT_ACTIONS, AUDIT_OUTCOMES, ROLES } from '../config/constants.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { loginThrottle } from '../utils/loginThrottle.js';
import { signToken } from '../utils/token.js';
import { recordAudit } from './audit.service.js';
import { ensureRoleCache, resolveUserAccess } from './rbac.service.js';

// Precomputed valid bcrypt cost-12 hash used for constant-time missing-user login checks
const DUMMY_PASSWORD_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKcEeO6V5f7oG4M0Z8s5hQ1lG4k6pD0wF4aK2';

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

/**
 * Public registration always creates a base MEMBER account regardless of client input.
 */
export const registerUser = async ({ name, email, password, phone }, req = null) => {
  const normalizedEmail = normalizeEmail(email);

  const existingUser = await User.findOne({ email: normalizedEmail }).lean();
  if (existingUser) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    phone: phone?.trim() || undefined,
    roles: [ROLES.MEMBER],
  });

  const roleMap = await ensureRoleCache();
  const { roles, role, permissions } = resolveUserAccess(user, roleMap);
  const token = signToken(user._id);
  const safeUser = {
    ...user.toJSON(),
    roles,
    role,
  };

  await recordAudit({
    req,
    actor: user,
    action: AUDIT_ACTIONS.AUTH_REGISTER,
    entityType: 'User',
    entityId: user._id,
    metadata: { roles },
  });

  return {
    user: safeUser,
    permissions,
    token,
  };
};

/**
 * Authenticate a user by email and password with constant-time invalid-email handling.
 */
export const loginUser = async ({ email, password }, req = null) => {
  const normalizedEmail = normalizeEmail(email);

  if (loginThrottle.isBlocked(normalizedEmail)) {
    throw ApiError.tooManyRequests(
      'Too many failed login attempts for this account. Please try again in 15 minutes.'
    );
  }

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    loginThrottle.recordFailure(normalizedEmail);
    // Record failure without any email or user identifier so account existence is never leaked
    await recordAudit({
      req,
      actor: null,
      action: AUDIT_ACTIONS.AUTH_LOGIN_FAILED,
      entityType: 'Auth',
      entityId: null,
      outcome: AUDIT_OUTCOMES.FAILURE,
      metadata: {},
    });
    throw ApiError.unauthorized('Invalid email or password');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    loginThrottle.recordFailure(normalizedEmail);
    await recordAudit({
      req,
      actor: null,
      action: AUDIT_ACTIONS.AUTH_LOGIN_FAILED,
      entityType: 'Auth',
      entityId: null,
      outcome: AUDIT_OUTCOMES.FAILURE,
      metadata: {},
    });
    throw ApiError.unauthorized('Invalid email or password');
  }

  if (!user.isActive) {
    throw ApiError.forbidden(
      'Your account has been deactivated. Please contact the masjid administration.'
    );
  }

  loginThrottle.reset(normalizedEmail);

  const loginTime = new Date();
  try {
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: loginTime } });
    user.lastLoginAt = loginTime;
  } catch {
    // Best-effort only
  }

  const roleMap = await ensureRoleCache();
  const { roles, role, permissions } = resolveUserAccess(user, roleMap);
  const token = signToken(user._id);
  const safeUser = {
    ...user.toJSON(),
    roles,
    role,
  };

  await recordAudit({
    req,
    actor: user,
    action: AUDIT_ACTIONS.AUTH_LOGIN,
    entityType: 'User',
    entityId: user._id,
    metadata: { roles },
  });

  return {
    user: safeUser,
    permissions,
    token,
  };
};

/**
 * Fetch active user profile by ID.
 */
export const getCurrentUser = async (userId) => {
  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Authentication required');
  }
  const roleMap = await ensureRoleCache();
  const { roles, role } = resolveUserAccess(user, roleMap);
  return {
    ...user.toJSON(),
    roles,
    role,
  };
};
