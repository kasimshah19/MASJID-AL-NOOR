import { z } from 'zod';
import { MAX_OVERRIDE_RANGE_DAYS, OVERRIDE_PRAYER_NAMES } from '../config/constants.js';
import { diffDaysISO } from '../lib/hijri.js';
import { toMinutes } from '../lib/prayerRules.js';
import {
  dateISOSchema,
  objectIdSchema,
  scalarIntQuerySchema,
  time24hSchema,
} from './common.validator.js';

export const overrideIdParamSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

export const listOverridesQuerySchema = z
  .object({
    page: scalarIntQuerySchema(1, 500, 'Page').optional(),
    limit: scalarIntQuerySchema(1, 50, 'Limit').optional(),
    upcoming: z.enum(['true', 'false']).optional(),
    prayer: z.enum(OVERRIDE_PRAYER_NAMES).optional(),
  })
  .strict();

export const createOverrideSchema = z
  .object({
    prayer: z.enum(OVERRIDE_PRAYER_NAMES),
    dateFrom: dateISOSchema,
    dateTo: dateISOSchema,
    azaanTime: time24hSchema.nullable().optional(),
    jamaatTime: time24hSchema.nullable().optional(),
    reason: z
      .string()
      .trim()
      .min(2, 'Reason must be at least 2 characters')
      .max(120, 'Reason cannot exceed 120 characters'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.dateFrom > data.dateTo) {
      ctx.addIssue({
        code: 'custom',
        path: ['dateTo'],
        message: 'End date must be on or after start date',
      });
    } else if (diffDaysISO(data.dateTo, data.dateFrom) + 1 > MAX_OVERRIDE_RANGE_DAYS) {
      ctx.addIssue({
        code: 'custom',
        path: ['dateTo'],
        message: `Override date range cannot exceed ${MAX_OVERRIDE_RANGE_DAYS} days`,
      });
    }

    if (!data.azaanTime && !data.jamaatTime) {
      ctx.addIssue({
        code: 'custom',
        path: ['azaanTime'],
        message: 'Provide at least an azaanTime or jamaatTime override',
      });
    }

    if (data.azaanTime && data.jamaatTime) {
      if (toMinutes(data.jamaatTime) < toMinutes(data.azaanTime)) {
        ctx.addIssue({
          code: 'custom',
          path: ['jamaatTime'],
          message: 'Override jamaatTime must be at or after azaanTime',
        });
      }
    }
  });

export const updateOverrideSchema = z
  .object({
    prayer: z.enum(OVERRIDE_PRAYER_NAMES).optional(),
    dateFrom: dateISOSchema.optional(),
    dateTo: dateISOSchema.optional(),
    azaanTime: time24hSchema.nullable().optional(),
    jamaatTime: time24hSchema.nullable().optional(),
    reason: z
      .string()
      .trim()
      .min(2, 'Reason must be at least 2 characters')
      .max(120, 'Reason cannot exceed 120 characters')
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
