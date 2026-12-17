import { z } from 'zod';
import { isAllowedGoogleMapsUrl } from '../utils/maps.js';

/**
 * Plain-text policy:
 * All MasjidSettings text fields are stored and returned verbatim as plain text.
 * Frontend views never parse them as HTML (no dangerouslySetInnerHTML).
 * heroImageUrl and photoUrl are omitted here so .strict() blocks arbitrary external URLs;
 * images can only be changed via POST/DELETE /api/settings/images/:kind.
 */

const PHONE_REGEX = /^[0-9+\-()\s]{7,20}$/;
const WHATSAPP_REGEX = /^\+?\d{8,15}$/;

const optionalSocialUrl = (allowedHosts, label) =>
  z
    .string()
    .trim()
    .refine(
      (val) => {
        if (val === '') return true;
        try {
          const parsed = new URL(val);
          return (
            parsed.protocol === 'https:' &&
            allowedHosts.includes(parsed.hostname.toLowerCase())
          );
        } catch {
          return false;
        }
      },
      `Invalid ${label} URL (must be https:// on ${allowedHosts[0]})`
    );

export const updateSettingsSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Masjid name must be at least 2 characters')
      .max(80, 'Masjid name cannot exceed 80 characters'),
    arabicName: z
      .string()
      .trim()
      .min(2, 'Arabic name must be at least 2 characters')
      .max(80, 'Arabic name cannot exceed 80 characters'),
    tagline: z
      .string()
      .trim()
      .max(120, 'Tagline cannot exceed 120 characters'),
    welcomeMessage: z
      .string()
      .trim()
      .max(600, 'Welcome message cannot exceed 600 characters'),
    aboutText: z
      .string()
      .trim()
      .max(3000, 'About text cannot exceed 3000 characters'),
    establishedYear: z.preprocess(
      (val) => (val === '' || val === undefined ? null : val),
      z
        .union([
          z.null(),
          z.coerce
            .number()
            .int('Established year must be a whole number')
            .min(1000, 'Established year must be at least 1000')
            .max(
              new Date().getFullYear(),
              'Established year cannot be in the future'
            ),
        ])
    ),
    openingNote: z
      .string()
      .trim()
      .max(200, 'Opening note cannot exceed 200 characters'),
    address: z
      .string()
      .trim()
      .max(300, 'Address cannot exceed 300 characters'),
    phone: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || (PHONE_REGEX.test(val) && /\d{4,}/.test(val)),
        'Phone must be 7-20 characters using digits, spaces, +, -, or parentheses'
      ),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .refine(
        (val) => val === '' || z.string().email().safeParse(val).success,
        'Please provide a valid email address'
      ),
    whatsappNumber: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || WHATSAPP_REGEX.test(val),
        'WhatsApp number must be 8-15 digits with optional leading +'
      ),
    googleMapsUrl: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || isAllowedGoogleMapsUrl(val),
        'Google Maps URL must be an https:// Google Maps link'
      ),
    facebookUrl: optionalSocialUrl(
      ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com'],
      'Facebook'
    ),
    instagramUrl: optionalSocialUrl(
      ['instagram.com', 'www.instagram.com'],
      'Instagram'
    ),
    youtubeUrl: optionalSocialUrl(
      ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'],
      'YouTube'
    ),
  })
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const imageKindParamsSchema = z.object({
  kind: z.enum(['hero', 'photo']),
});
