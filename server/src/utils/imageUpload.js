/**
 * Compatibility exports preserving multer image limits and magic-byte verification
 * via the shared fileValidation utility.
 */
import { FILE_MIME_TYPES, validateFile } from './fileValidation.js';

export const ALLOWED_MIME_TYPES = new Set([
  FILE_MIME_TYPES.jpeg,
  FILE_MIME_TYPES.png,
  FILE_MIME_TYPES.webp,
]);

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const verifyImageMagicBytes = (buffer) =>
  validateFile({
    buffer,
    allowedTypes: ['jpeg', 'png', 'webp'],
    maxBytes: MAX_IMAGE_BYTES,
  }).mimeType;
