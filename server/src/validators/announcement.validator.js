import { z } from 'zod';
import { ANNOUNCEMENT_CATEGORIES } from '../config/constants.js';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const createAnnouncementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(120, 'Title cannot exceed 120 characters'),
  content: z
    .string()
    .trim()
    .min(10, 'Content must be at least 10 characters')
    .max(5000, 'Content cannot exceed 5000 characters'),
  category: z.enum(ANNOUNCEMENT_CATEGORIES).optional(),
  isPinned: z.boolean().optional(),
  eventDate: z.coerce.date().optional(),
});

export const updateAnnouncementSchema = createAnnouncementSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listAnnouncementsQuerySchema = paginationQuerySchema.extend({
  category: z.enum(ANNOUNCEMENT_CATEGORIES).optional(),
});

export const announcementIdParamsSchema = z.object({
  id: objectIdSchema,
});
