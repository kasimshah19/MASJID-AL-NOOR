import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import env from '../config/env.js';
import ApiError from './ApiError.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Inspect magic bytes directly so spoofed extensions or Content-Type headers are rejected.
 */
export const verifyImageMagicBytes = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    throw ApiError.badRequest(
      'Invalid image file. Only genuine JPEG, PNG, or WebP images are allowed'
    );
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" ... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  throw ApiError.badRequest(
    'Invalid image file. Only genuine JPEG, PNG, or WebP images are allowed'
  );
};

const configureCloudinary = () => {
  if (!env.cloudinary.isConfigured) {
    throw new ApiError(503, 'Image uploads are not configured on the server');
  }

  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
};

export const uploadBufferToCloudinary = async (buffer, kind) => {
  configureCloudinary();

  const maxWidth = kind === 'hero' ? 2400 : 1200;
  const publicId = `${kind}-${crypto.randomUUID()}`;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'masjid-al-noor',
        public_id: publicId,
        resource_type: 'image',
        overwrite: false,
        transformation: [
          {
            width: maxWidth,
            crop: 'limit',
            fetch_format: 'auto',
            quality: 'auto',
          },
        ],
      },
      (error, result) => {
        if (error) {
          return reject(
            new ApiError(502, error.message || 'Cloudinary upload failed')
          );
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });
};

export const deleteCloudinaryImageBestEffort = async (publicId) => {
  if (!publicId || !env.cloudinary.isConfigured) return;

  try {
    configureCloudinary();
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (err) {
    // Cleanup must never fail the main settings request
    console.warn(`[WARN] Failed to delete old Cloudinary asset ${publicId}:`, err.message);
  }
};

export { ALLOWED_MIME_TYPES, MAX_IMAGE_BYTES };
