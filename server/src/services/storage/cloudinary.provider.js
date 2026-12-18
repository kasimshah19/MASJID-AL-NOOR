import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import env from '../../config/env.js';
import { FILE_VISIBILITIES, STORAGE_PROVIDERS } from '../../config/constants.js';
import ApiError from '../../utils/ApiError.js';

/**
 * Cloudinary storage provider implementing the StorageProvider contract.
 * Public files use type "upload"; private files use Cloudinary "authenticated" assets + signed URLs.
 */
export const createCloudinaryProvider = () => {
  const isConfigured = () => Boolean(env.cloudinary.isConfigured);

  const ensureConfigured = () => {
    if (!isConfigured()) {
      throw new ApiError(503, 'Image uploads are not configured on the server');
    }

    cloudinary.config({
      cloud_name: env.cloudinary.cloudName,
      api_key: env.cloudinary.apiKey,
      api_secret: env.cloudinary.apiSecret,
      secure: true,
    });
  };

  const upload = async ({
    buffer,
    folder = 'masjid-al-noor',
    kind = 'generic',
    mimeType = 'image/png',
    visibility = FILE_VISIBILITIES.PUBLIC,
  }) => {
    ensureConfigured();

    const isPdf = mimeType === 'application/pdf';
    const resourceType = isPdf ? 'raw' : 'image';
    const isPrivate = visibility === FILE_VISIBILITIES.PRIVATE;
    const maxWidth =
      kind === 'hero' || kind === 'settings-hero' ? 2400 : 1200;
    const publicId = `${kind}-${crypto.randomUUID()}`;

    const options = {
      folder,
      public_id: publicId,
      resource_type: resourceType,
      type: isPrivate ? 'authenticated' : 'upload',
      overwrite: false,
      ...(isPdf
        ? {}
        : {
            transformation: [
              {
                width: maxWidth,
                crop: 'limit',
                fetch_format: 'auto',
                quality: 'auto',
              },
            ],
          }),
    };

    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        options,
        (error, result) => {
          if (error) {
            return reject(
              new ApiError(502, error.message || 'Cloudinary upload failed')
            );
          }

          return resolve({
            key: result.public_id,
            url: isPrivate ? '' : result.secure_url,
            size: buffer.length,
            mimeType,
            provider: STORAGE_PROVIDERS.CLOUDINARY,
          });
        }
      );

      stream.end(buffer);
    });
  };

  const remove = async (key) => {
    if (!key || !isConfigured()) return false;

    try {
      ensureConfigured();
      const res = await cloudinary.uploader.destroy(key, {
        resource_type: 'image',
      });
      if (res?.result === 'not found') {
        await cloudinary.uploader.destroy(key, {
          resource_type: 'raw',
        });
      }
      return true;
    } catch (err) {
      console.warn(
        `[WARN] Failed to delete Cloudinary asset ${key}:`,
        err.message
      );
      return false;
    }
  };

  const getUrl = (key) => {
    if (!key || !isConfigured()) return '';
    ensureConfigured();
    return cloudinary.url(key, { secure: true, type: 'upload' });
  };

  const getSignedUrl = (key, { expiresInSeconds = 300 } = {}) => {
    if (!key || !isConfigured()) {
      throw new ApiError(503, 'File storage is not configured on the server');
    }
    ensureConfigured();
    const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;
    return cloudinary.url(key, {
      secure: true,
      type: 'authenticated',
      sign_url: true,
      expires_at: expiresAt,
    });
  };

  return {
    isConfigured,
    upload,
    remove,
    getUrl,
    getSignedUrl,
  };
};
