import { z } from 'zod';
import { PRAYER_NAMES, PRAYERS } from '../config/constants.js';
import { toMinutes } from '../lib/prayerRules.js';
import { time24hSchema } from './common.validator.js';

export const prayerNameParamSchema = z.object({
  name: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.enum(PRAYER_NAMES)),
});

export const updatePrayerTimeSchema = z
  .object({
    azaanTime: time24hSchema,
    jamaatTime: time24hSchema,
    khutbahTime: time24hSchema.nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const azaanMin = toMinutes(data.azaanTime);
    const jamaatMin = toMinutes(data.jamaatTime);
    if (jamaatMin < azaanMin) {
      ctx.addIssue({
        code: 'custom',
        path: ['jamaatTime'],
        message: 'Jamaat time must be at or after the azaan time',
      });
    }
    if (data.khutbahTime) {
      const khutbahMin = toMinutes(data.khutbahTime);
      if (khutbahMin < azaanMin) {
        ctx.addIssue({
          code: 'custom',
          path: ['khutbahTime'],
          message: 'Khutbah time must be at or after the azaan time',
        });
      }
      if (jamaatMin < khutbahMin) {
        ctx.addIssue({
          code: 'custom',
          path: ['jamaatTime'],
          message: 'Jamaat time must be at or after the khutbah time',
        });
      }
    }
  });

const bulkPrayerItemSchema = z
  .object({
    name: z.enum(PRAYER_NAMES),
    azaanTime: time24hSchema,
    jamaatTime: time24hSchema,
    khutbahTime: time24hSchema.nullable().optional(),
  })
  .strict();

export const bulkUpdatePrayerTimesSchema = z
  .object({
    prayers: z
      .array(bulkPrayerItemSchema)
      .length(
        PRAYER_NAMES.length,
        `Exactly ${PRAYER_NAMES.length} prayers must be provided`
      ),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seen = new Set();

    data.prayers.forEach((item, index) => {
      if (seen.has(item.name)) {
        ctx.addIssue({
          code: 'custom',
          path: ['prayers', index, 'name'],
          message: `Duplicate prayer name: ${item.name}`,
        });
      }
      seen.add(item.name);

      if (item.khutbahTime && item.name !== PRAYERS.JUMMAH) {
        ctx.addIssue({
          code: 'custom',
          path: ['prayers', index, 'khutbahTime'],
          message: 'khutbahTime is only allowed for JUMMAH',
        });
      }

      const aMin = toMinutes(item.azaanTime);
      const jMin = toMinutes(item.jamaatTime);
      if (jMin < aMin) {
        ctx.addIssue({
          code: 'custom',
          path: ['prayers', index, 'jamaatTime'],
          message: 'Jamaat time must be at or after the azaan time',
        });
      }

      if (item.khutbahTime) {
        const kMin = toMinutes(item.khutbahTime);
        if (kMin < aMin) {
          ctx.addIssue({
            code: 'custom',
            path: ['prayers', index, 'khutbahTime'],
            message: 'Khutbah time must be at or after the azaan time',
          });
        }
        if (jMin < kMin) {
          ctx.addIssue({
            code: 'custom',
            path: ['prayers', index, 'jamaatTime'],
            message: 'Jamaat time must be at or after the khutbah time',
          });
        }
      }
    });

    const missing = PRAYER_NAMES.filter((name) => !seen.has(name));
    if (missing.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['prayers'],
        message: `Missing required prayer(s): ${missing.join(', ')}`,
      });
    }
  });
