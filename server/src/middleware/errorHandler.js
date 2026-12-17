import { ZodError } from 'zod';
import multer from 'multer';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';

/**
 * Global Express error handling middleware.
 * Normalizes operational, validation, Mongoose, Multer, and unexpected errors into JSON.
 * In production, 5xx errors return a generic message plus X-Request-Id correlation ID without internal details.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = 500;
  let message = 'Something went wrong';
  let errors;
  let code;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.details;
    code = err.code;
  } else if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      statusCode = 413;
      message = 'Image size must not exceed 5 MB';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      statusCode = 400;
      message = 'Only one image file can be uploaded at a time';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      statusCode = 400;
      message = "Unexpected upload field. Please send the file under field name 'image'";
    } else {
      statusCode = 400;
      message = err.message || 'Invalid file upload';
    }
  } else if (err?.type === 'entity.too.large' || err?.status === 413) {
    statusCode = 413;
    message = 'Request payload exceeds maximum allowed size';
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    errors = err.issues.map((issue) => ({
      field: issue.path.length ? issue.path.join('.') : 'input',
      message: issue.message,
    }));
  } else if (err?.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err?.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid resource identifier';
  } else if (err?.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyValue || {})[0];
    message = duplicateField
      ? `A record with this ${duplicateField} already exists`
      : 'Duplicate key conflict';
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message = 'Malformed JSON request body';
  }

  if (statusCode >= 500) {
    // Log correlated request ID without request bodies, cookies, or secrets
    console.error(
      `[ERROR] [${req.id || 'no-id'}] ${req.method} ${req.originalUrl} ->`,
      env.isProd ? err?.message || 'Unexpected error' : err
    );
    if (env.isProd) {
      message = 'Something went wrong';
      errors = undefined;
    }
  }

  const response = {
    success: false,
    message,
  };

  if (statusCode >= 500 && req.id) {
    response.requestId = req.id;
  }

  if (code) {
    response.code = code;
  }

  if (errors && errors.length > 0) {
    response.errors = errors;
  }

  if (env.isDev) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

export default errorHandler;
