import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES, ROLE_VALUES } from '../config/constants.js';
import { SYSTEM_ROLE_MAP } from '../config/rbac.catalog.js';
import { getPrimaryRole, normalizeRoleKeys } from '../lib/access.js';

const BCRYPT_COST = 12;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    roles: {
      type: [String],
      // Omit default so pre-migration docs without `roles` hydrate with undefined rather than dropping legacy `role`
      validate: {
        validator(values) {
          return (
            Array.isArray(values) &&
            values.length >= 1 &&
            values.every((r) => ROLE_VALUES.includes(r))
          );
        },
        message: 'User contains one or more invalid role keys',
      },
    },
    // @deprecated Legacy single-role mirror computed from `roles[]`; removal planned for Phase 24.
    role: {
      type: String,
      enum: ROLE_VALUES,
      default: ROLES.MEMBER,
    },
    phone: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    passwordChangedAt: {
      type: Date,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ roles: 1 });
userSchema.index({ role: 1 });

userSchema.pre('validate', function () {
  const source =
    Array.isArray(this.roles) && this.roles.length > 0
      ? this.roles
      : [this.role || ROLES.MEMBER];

  const normalized = normalizeRoleKeys(source);
  if (!normalized.includes(ROLES.MEMBER)) {
    normalized.push(ROLES.MEMBER);
  }

  // Sort roles deterministically by catalog priority so primary role is first
  normalized.sort((a, b) => {
    const pA = SYSTEM_ROLE_MAP.get(a)?.priority ?? Number.MAX_SAFE_INTEGER;
    const pB = SYSTEM_ROLE_MAP.get(b)?.priority ?? Number.MAX_SAFE_INTEGER;
    return pA !== pB ? pA - pB : a.localeCompare(b);
  });

  this.roles = normalized;
  this.role = getPrimaryRole(this.roles, SYSTEM_ROLE_MAP) || ROLES.MEMBER;
});

userSchema.pre('save', async function () {
  // Always keep legacy `role` synced to the highest-priority role in `roles[]`
  this.role = getPrimaryRole(this.roles, SYSTEM_ROLE_MAP) || ROLES.MEMBER;

  if (!this.isModified('password')) return;
  const wasNew = this.isNew;
  this.password = await bcrypt.hash(this.password, BCRYPT_COST);
  // Record passwordChangedAt only for existing accounts so prior JWT sessions expire immediately
  if (!wasNew) {
    this.passwordChangedAt = new Date();
  }
});

/**
 * Compare a plaintext password candidate against the stored hash.
 */
userSchema.methods.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

const User = mongoose.model('User', userSchema);

export default User;
