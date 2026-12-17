import { z } from 'zod';
import { PRAYER_NAMES } from '../config/constants.js';
import { time24hSchema } from './common.validator.js';

const toMinutes = (hhmm) => {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

export const prayerNameParamSchema = z.object({
  name: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.enum(PRAYER_NAMES)),
});

/**
 * Single prayer update schema.
 * Note: Cross-prayer day ordering (e.g. Fajr < Zuhr) is intentionally NOT blocked
 * because masjids can have seasonal or special schedules.
 */
export const updatePrayerTimeSchema = z
  .object({
    azaanTime: time24hSchema,
    jamaatTime: time24hSchema,
  })
  .strict()
  .refine((data) => toMinutes(data.jamaatTime) >= toMinutes(data.azaanTime), {
    path: ['jamaatTime'],
    message: 'Jamaat time must be at or after the azaan time',
  });

const bulkPrayerItemSchema = z
  .object({
    name: z.enum(PRAYER_NAMES),
    azaanTime: time24hSchema,
    jamaatTime: time24hSchema,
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

      if (toMinutes(item.jamaatTime) < toMinutes(item.azaanTime)) {
        ctx.addIssue({
          code: 'custom',
          path: ['prayers', index, 'jamaatTime'],
          message: 'Jamaat time must be at or after the azaan time',
        });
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
