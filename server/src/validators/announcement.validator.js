import { z } from 'zod';
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORIES_MAP,
} from '../config/constants.js';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

const ISO_DATE_PREFIX_REGEX = /^\d{4}-\d{2}-\d{2}(?:[T\s].*)?$/;

const eventDateSchema = z.union([
  z.null(),
  z
    .string()
    .trim()
    .refine(
      (val) => ISO_DATE_PREFIX_REGEX.test(val) && !Number.isNaN(Date.parse(val)),
      'Invalid event date format'
    )
    .transform((val) => {
      const parsed = new Date(val);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }),
]);

const titleSchema = z
  .string()
  .trim()
  .min(3, 'Title must be at least 3 characters')
  .max(120, 'Title cannot exceed 120 characters');

const contentSchema = z
  .string()
  .trim()
  .min(10, 'Content must be at least 10 characters')
  .max(5000, 'Content cannot exceed 5000 characters');

const announcementFields = {
  title: titleSchema,
  content: contentSchema,
  category: z.enum(ANNOUNCEMENT_CATEGORIES),
  isPinned: z.boolean(),
  eventDate: eventDateSchema,
};

export const createAnnouncementSchema = z
  .object({
    title: announcementFields.title,
    content: announcementFields.content,
    category: announcementFields.category.default(ANNOUNCEMENT_CATEGORIES_MAP.NOTICE),
    isPinned: announcementFields.isPinned.default(false),
    eventDate: announcementFields.eventDate.optional(),
  })
  .strict();

export const updateAnnouncementSchema = z
  .object(announcementFields)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

const optionalBooleanQuery = z
  .enum(['true', 'false'])
  .transform((val) => val === 'true')
  .optional();

export const listAnnouncementsQuerySchema = paginationQuerySchema.extend({
  category: z.enum(ANNOUNCEMENT_CATEGORIES).optional(),
  search: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z
      .string()
      .trim()
      .min(2, 'Search must be at least 2 characters')
      .max(60, 'Search cannot exceed 60 characters')
      .optional()
  ),
  upcoming: optionalBooleanQuery,
  mine: optionalBooleanQuery,
  sort: z.enum(['latest', 'eventDate']).default('latest'),
});

export const announcementIdParamsSchema = z.object({
  id: objectIdSchema,
});
