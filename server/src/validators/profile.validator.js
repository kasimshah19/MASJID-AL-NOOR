import { z } from 'zod';

/**
 * Zod schemas for authenticated user profile updates and password changes.
 */
export const updateProfileSchema = z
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

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password cannot exceed 72 characters')
      .regex(/[a-zA-Z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
  })
  .strict()
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from current password',
    path: ['newPassword'],
  });
