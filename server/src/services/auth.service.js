import bcrypt from 'bcryptjs';
import { ROLES } from '../config/constants.js';
import { getPermissionsForRole } from '../config/permissions.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { loginThrottle } from '../utils/loginThrottle.js';
import { signToken } from '../utils/token.js';

// Precomputed valid bcrypt cost-12 hash used for constant-time missing-user login checks
const DUMMY_PASSWORD_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKcEeO6V5f7oG4M0Z8s5hQ1lG4k6pD0wF4aK2';

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

/**
 * Public registration always creates a MEMBER account regardless of client input.
 */
export const registerUser = async ({ name, email, password, phone }) => {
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
    role: ROLES.MEMBER,
  });

  const token = signToken(user._id);
  const safeUser = user.toJSON();
  return {
    user: safeUser,
    permissions: getPermissionsForRole(safeUser.role),
    token,
  };
};

/**
 * Authenticate a user by email and password with constant-time invalid-email handling.
 */
export const loginUser = async ({ email, password }) => {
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
    throw ApiError.unauthorized('Invalid email or password');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    loginThrottle.recordFailure(normalizedEmail);
    throw ApiError.unauthorized('Invalid email or password');
  }

  if (!user.isActive) {
    throw ApiError.forbidden(
      'Your account has been deactivated. Please contact the masjid administration.'
    );
  }

  loginThrottle.reset(normalizedEmail);

  const loginTime = new Date();
  // Fire-and-forget update safely wrapped so logging login timestamp can never break authentication
  try {
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: loginTime } });
    user.lastLoginAt = loginTime;
  } catch {
    // Best-effort only
  }

  const token = signToken(user._id);
  const safeUser = user.toJSON();
  return {
    user: safeUser,
    permissions: getPermissionsForRole(safeUser.role),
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
  return user.toJSON();
};
