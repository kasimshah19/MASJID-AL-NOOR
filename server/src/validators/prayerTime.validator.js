import { z } from 'zod';
import { time24hSchema } from './common.validator.js';

export const updatePrayerTimeSchema = z.object({
  azaanTime: time24hSchema,
  jamaatTime: time24hSchema,
});
