import ApiError from './ApiError.js';

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

export const FILE_MIME_TYPES = Object.freeze({
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
});

/**
 * Inspect file magic bytes to identify genuine JPEG, PNG, WebP, or PDF buffers.
 * Never trusts client-provided MIME headers or filenames alone.
 */
export const detectFileTypeFromMagicBytes = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return null;
  }

  // JPEG: FF D8 FF
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'webp';
  }

  // PDF: %PDF
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return 'pdf';
  }

  return null;
};

/**
 * Validate uploaded buffer against size limits and magic-byte allowlist.
 * Throws ApiError.badRequest on empty, oversized, or disallowed files.
 */
export const validateFile = ({
  buffer,
  allowedTypes = ['jpeg', 'png', 'webp'],
  maxBytes = DEFAULT_MAX_BYTES,
}) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw ApiError.badRequest('File buffer is empty or missing');
  }

  if (buffer.length > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw ApiError.badRequest(`File exceeds maximum size of ${maxMb} MB`);
  }

  const detectedType = detectFileTypeFromMagicBytes(buffer);
  if (!detectedType || !allowedTypes.includes(detectedType)) {
    const readable = allowedTypes.map((t) => t.toUpperCase()).join(', ');
    throw ApiError.badRequest(
      `Invalid file content. Only genuine ${readable} files are allowed`
    );
  }

  return {
    type: detectedType,
    mimeType: FILE_MIME_TYPES[detectedType],
    size: buffer.length,
  };
};
