import { z } from 'zod';
import { ROLE_VALUES, USER_SORT_FIELDS } from '../config/constants.js';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(60, 'Name cannot exceed 60 characters'),
    email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[a-zA-Z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    phone: z.string().trim().max(30).optional(),
  })
  .strict();

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const userIdParamsSchema = z.object({
  id: objectIdSchema,
});

export const listUsersQuerySchema = paginationQuerySchema.extend({
  role: z.enum(ROLE_VALUES).optional(),
  search: z.string().trim().max(100).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
  sort: z.enum(USER_SORT_FIELDS).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export const createUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(60, 'Name cannot exceed 60 characters'),
    email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
    roles: z
      .array(z.string().trim().min(1))
      .max(20, 'Too many roles specified')
      .optional(),
    // @deprecated Kept for legacy API compatibility; prefer `roles[]`
    role: z.enum(ROLE_VALUES).optional(),
    phone: z
      .string()
      .trim()
      .max(30, 'Phone cannot exceed 30 characters')
      .optional(),
  })
  .strict();

export const updateUserDetailsSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(60, 'Name cannot exceed 60 characters')
      .optional(),
    phone: z
      .string()
      .trim()
      .max(30, 'Phone cannot exceed 30 characters')
      .optional(),
  })
  .strict()
  .refine((data) => data.name !== undefined || data.phone !== undefined, {
    message: 'At least one field must be provided',
    path: ['name'],
  });

export const updateRolesSchema = z
  .object({
    roles: z.array(z.string().trim().min(1)).max(20, 'Too many roles specified'),
  })
  .strict();

// @deprecated Legacy single-role validator retained for backward compatibility
export const updateRoleSchema = z
  .object({
    role: z.enum(ROLE_VALUES),
  })
  .strict();

export const updateStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();
