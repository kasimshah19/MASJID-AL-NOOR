import { z } from 'zod';
import {
  ASR_SCHOOL_IDS,
  CALC_METHOD_IDS,
  JAMAAT_ROUND_OPTIONS,
  JAMAAT_RULE_TYPE_VALUES,
  JAMAAT_RULE_TYPES,
  PRAYER_MODE_VALUES,
} from '../config/constants.js';
import { isValidIanaTimeZone } from '../models/PrayerSettings.js';
import { toMinutes } from '../lib/prayerRules.js';
import { dateISOSchema, time24hSchema } from './common.validator.js';

const azaanOffsetSchema = z.number().int('Offset must be a whole number').min(0).max(30);

const azaanOffsetsPatchSchema = z
  .object({
    FAJR: azaanOffsetSchema.optional(),
    ZUHR: azaanOffsetSchema.optional(),
    ASR: azaanOffsetSchema.optional(),
    MAGHRIB: azaanOffsetSchema.optional(),
    ISHA: azaanOffsetSchema.optional(),
  })
  .strict();

const jamaatRuleItemSchema = z
  .object({
    type: z.enum(JAMAAT_RULE_TYPE_VALUES),
    fixedTime: time24hSchema.nullable().optional(),
    offsetMinutes: z.number().int().min(0).max(120).optional(),
    roundUpTo: z
      .number()
      .int()
      .refine((v) => JAMAAT_ROUND_OPTIONS.includes(v), {
        message: 'roundUpTo must be 1, 5, or 10',
      })
      .optional(),
  })
  .strict()
  .superRefine((rule, ctx) => {
    if (rule.type === JAMAAT_RULE_TYPES.FIXED && !rule.fixedTime) {
      ctx.addIssue({
        code: 'custom',
        path: ['fixedTime'],
        message: 'fixedTime is required when Jamaat rule type is FIXED',
      });
    }
    if (
      rule.type === JAMAAT_RULE_TYPES.OFFSET &&
      (rule.offsetMinutes === undefined || rule.offsetMinutes === null)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['offsetMinutes'],
        message: 'offsetMinutes is required when Jamaat rule type is OFFSET',
      });
    }
  });

const jamaatRulesPatchSchema = z
  .object({
    FAJR: jamaatRuleItemSchema.optional(),
    ZUHR: jamaatRuleItemSchema.optional(),
    ASR: jamaatRuleItemSchema.optional(),
    MAGHRIB: jamaatRuleItemSchema.optional(),
    ISHA: jamaatRuleItemSchema.optional(),
  })
  .strict();

const jummahExtraSessionSchema = z
  .object({
    label: z.string().trim().min(1, 'Session label is required').max(40),
    azaanTime: time24hSchema,
    khutbahTime: time24hSchema,
    jamaatTime: time24hSchema,
  })
  .strict()
  .superRefine((s, ctx) => {
    const aMin = toMinutes(s.azaanTime);
    const kMin = toMinutes(s.khutbahTime);
    const jMin = toMinutes(s.jamaatTime);
    if (kMin < aMin) {
      ctx.addIssue({
        code: 'custom',
        path: ['khutbahTime'],
        message: 'Khutbah time must be at or after azaan time',
      });
    }
    if (jMin < kMin) {
      ctx.addIssue({
        code: 'custom',
        path: ['jamaatTime'],
        message: 'Jamaat time must be at or after khutbah time',
      });
    }
  });

const ramadanPatchSchema = z
  .object({
    taraweehTime: time24hSchema.nullable().optional(),
    taraweehRakats: z
      .number()
      .int()
      .refine((v) => v === 8 || v === 20, { message: 'Taraweeh rakats must be 8 or 20' })
      .nullable()
      .optional(),
    sehriPrecautionMinutes: z.number().int().min(0).max(30).optional(),
    iftarOffsetMinutes: z.number().int().min(0).max(10).optional(),
  })
  .strict();

const forbiddenWindowsPatchSchema = z
  .object({
    sunriseMinutes: z.number().int().min(5).max(45).optional(),
    zawalMinutes: z.number().int().min(2).max(30).optional(),
    sunsetMinutes: z.number().int().min(5).max(45).optional(),
  })
  .strict();

export const prayerSettingsPatchSchema = z
  .object({
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    timezone: z
      .string()
      .trim()
      .refine(isValidIanaTimeZone, { message: 'Invalid IANA timezone identifier' })
      .optional(),
    calcMethod: z
      .number()
      .int()
      .refine((v) => CALC_METHOD_IDS.includes(v), {
        message: 'Unsupported calculation method ID',
      })
      .optional(),
    school: z
      .number()
      .int()
      .refine((v) => ASR_SCHOOL_IDS.includes(v), {
        message: 'School must be 0 (Standard/Shafi) or 1 (Hanafi)',
      })
      .optional(),
    azaanOffsets: azaanOffsetsPatchSchema.optional(),
    jamaatRules: jamaatRulesPatchSchema.optional(),
    jummahExtraSessions: z.array(jummahExtraSessionSchema).max(2).optional(),
    ramadan: ramadanPatchSchema.optional(),
    forbiddenWindows: forbiddenWindowsPatchSchema.optional(),
    hijriAdjustmentDays: z.number().int().min(-2).max(2).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one setting field must be provided',
  });

export const verifyPrayerSettingsSchema = z
  .object({
    note: z.string().trim().max(200, 'Note cannot exceed 200 characters').optional(),
  })
  .strict();

export const modeSwitchSchema = z
  .object({
    mode: z.enum(PRAYER_MODE_VALUES),
  })
  .strict();

export const previewSettingsSchema = z
  .object({
    draft: prayerSettingsPatchSchema.optional(),
    fromDate: dateISOSchema.optional(),
    days: z.number().int().min(1).max(14).default(7),
  })
  .strict();
