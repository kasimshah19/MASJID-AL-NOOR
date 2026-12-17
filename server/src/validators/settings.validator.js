import { z } from 'zod';

export const updateSettingsSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    arabicName: z.string().trim().min(2).max(120).optional(),
    tagline: z.string().trim().max(200).optional(),
    welcomeMessage: z.string().trim().max(1000).optional(),
    address: z.string().trim().max(300).optional(),
    phone: z.string().trim().max(40).optional(),
    email: z.string().trim().email('Invalid email format').optional(),
    googleMapsUrl: z.string().trim().url('Invalid Google Maps URL').optional(),
    photoUrl: z.string().trim().url('Invalid photo URL').or(z.literal('')).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one setting field must be provided',
  });
