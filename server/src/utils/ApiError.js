/**
 * Custom operational error class for consistent API error responses.
 */
class ApiError extends Error {
  constructor(statusCode, message, details = undefined, code = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = Array.isArray(details) ? details : undefined;
    this.code = code || undefined;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Bad request', details, code) {
    return new ApiError(400, message, details, code);
  }

  static unauthorized(message = 'Unauthorized', code) {
    return new ApiError(401, message, undefined, code);
  }

  static forbidden(message = 'Forbidden', code) {
    return new ApiError(403, message, undefined, code);
  }

  static notFound(message = 'Resource not found') {
    return new ApiError(404, message);
  }

  static conflict(message = 'Conflict', details) {
    return new ApiError(409, message, details);
  }

  static tooManyRequests(message = 'Too many requests, please try again later') {
    return new ApiError(429, message);
  }
}

export default ApiError;
