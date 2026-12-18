import { z } from 'zod';
import { TIME_24H_REGEX } from '../config/constants.js';

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(50, 'Limit cannot exceed 50')
    .default(10),
});

export const time24hSchema = z
  .string()
  .trim()
  .regex(TIME_24H_REGEX, 'Time must be in 24-hour HH:mm format');

export const dateISOSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((val) => {
    const [y, m, d] = val.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d
    );
  }, 'Invalid calendar date');

/**
 * Rejects arrays, objects, and operator values on query parameters before parsing integers.
 */
export const scalarIntQuerySchema = (min, max, label = 'Value') =>
  z
    .string()
    .trim()
    .regex(/^-?\d+$/, `${label} must be an integer`)
    .transform((val) => Number.parseInt(val, 10))
    .refine((n) => Number.isInteger(n) && n >= min && n <= max, {
      message: `${label} must be between ${min} and ${max}`,
    });
