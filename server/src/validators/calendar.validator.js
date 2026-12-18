import { z } from 'zod';
import {
  SPECIAL_TIMING_STATUS_VALUES,
  SPECIAL_TIMING_TYPE_VALUES,
} from '../config/constants.js';
import {
  dateISOSchema,
  scalarIntQuerySchema,
  time24hSchema,
} from './common.validator.js';

export const scheduleDateQuerySchema = z
  .object({
    date: dateISOSchema.optional(),
  })
  .strict();

export const scheduleMonthQuerySchema = z
  .object({
    year: scalarIntQuerySchema(2000, 2100, 'Year').optional(),
    month: scalarIntQuerySchema(1, 12, 'Month').optional(),
  })
  .strict();

export const ramadanQuerySchema = z
  .object({
    hijriYear: scalarIntQuerySchema(1400, 1600, 'Hijri year').optional(),
  })
  .strict();

export const hijriCalendarQuerySchema = z
  .object({
    year: scalarIntQuerySchema(2000, 2100, 'Year').optional(),
    month: scalarIntQuerySchema(1, 12, 'Month').optional(),
    includeSunnahFasts: z.enum(['true', 'false']).optional(),
  })
  .strict();

export const hijriConfirmationParamSchema = z
  .object({
    hijriYear: scalarIntQuerySchema(1400, 1600, 'Hijri year'),
    hijriMonth: scalarIntQuerySchema(1, 12, 'Hijri month'),
  })
  .strict();

export const confirmationBodySchema = z
  .object({
    startsOn: dateISOSchema,
    source: z
      .string()
      .trim()
      .min(2, 'Confirmation source is required')
      .max(120, 'Source cannot exceed 120 characters'),
    note: z.string().trim().max(200, 'Note cannot exceed 200 characters').optional(),
  })
  .strict();

export const specialTimingParamSchema = z
  .object({
    type: z.enum(SPECIAL_TIMING_TYPE_VALUES),
    hijriYear: scalarIntQuerySchema(1400, 1600, 'Hijri year'),
  })
  .strict();

const specialSessionSchema = z
  .object({
    label: z.string().trim().min(1, 'Session label is required').max(60),
    time: time24hSchema,
    venue: z.string().trim().max(100, 'Venue cannot exceed 100 characters').optional(),
    note: z.string().trim().max(200, 'Note cannot exceed 200 characters').optional(),
  })
  .strict();

export const specialTimingBodySchema = z
  .object({
    status: z.enum(SPECIAL_TIMING_STATUS_VALUES),
    sessions: z
      .array(specialSessionSchema)
      .min(1, 'At least one Eid session is required')
      .max(4, 'Maximum 4 sessions allowed'),
  })
  .strict();
