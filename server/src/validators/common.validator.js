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
