import multer from 'multer';
import ApiError from '../utils/ApiError.js';
import { ALLOWED_MIME_TYPES, MAX_IMAGE_BYTES } from '../utils/imageUpload.js';

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    // Coarse pre-check; magic bytes are strictly verified downstream before upload
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(
        ApiError.badRequest(
          'Unsupported file type. Only JPEG, PNG, and WebP images are allowed'
        )
      );
    }
    return cb(null, true);
  },
});

export const uploadSingleImage = uploader.single('image');
