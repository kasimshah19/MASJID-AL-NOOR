import ApiError from '../utils/ApiError.js';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH']);

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Recursively check for prototype-pollution keys and strip MongoDB operator keys ("$" or ".").
 * Returns { clean, dangerousKey } cleanly without mutating the source prototype chain.
 */
export const sanitizeValue = (value) => {
  if (Array.isArray(value)) {
    const cleanArr = [];
    for (const item of value) {
      const res = sanitizeValue(item);
      if (res.dangerousKey) return res;
      cleanArr.push(res.clean);
    }
    return { clean: cleanArr, dangerousKey: null };
  }

  if (!isPlainObject(value)) {
    return { clean: value, dangerousKey: null };
  }

  const cleanObj = {};
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      return { clean: null, dangerousKey: key };
    }
    if (key.startsWith('$') || key.includes('.')) {
      continue;
    }
    const res = sanitizeValue(value[key]);
    if (res.dangerousKey) return res;
    cleanObj[key] = res.clean;
  }

  return { clean: cleanObj, dangerousKey: null };
};

/**
 * Express 5-safe input sanitizer for req.body, req.params, and copied req.query.
 * Strips NoSQL operator keys and rejects prototype-pollution attempts with HTTP 400.
 */
export const sanitizeInput = (req, _res, next) => {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    const { clean, dangerousKey } = sanitizeValue(req.body);
    if (dangerousKey) {
      return next(ApiError.badRequest(`Invalid key "${dangerousKey}" in request body`));
    }
    req.body = clean;
  }

  if (req.params && typeof req.params === 'object') {
    const { clean, dangerousKey } = sanitizeValue(req.params);
    if (dangerousKey) {
      return next(ApiError.badRequest(`Invalid key "${dangerousKey}" in request params`));
    }
    req.params = clean;
  }

  if (req.query && typeof req.query === 'object') {
    const { clean, dangerousKey } = sanitizeValue(req.query);
    if (dangerousKey) {
      return next(ApiError.badRequest(`Invalid key "${dangerousKey}" in query parameters`));
    }
    // Express 5 defines req.query as a read-only getter on IncomingMessage
    Object.defineProperty(req, 'query', {
      value: clean,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }

  return next();
};

/**
 * Enforce application/json Content-Type on JSON write endpoints (returns 415 otherwise).
 * Multipart image upload routes and empty zero-body endpoints (e.g. logout, reset-password) are exempted.
 */
export const requireJsonContentType = (req, res, next) => {
  if (!WRITE_METHODS.has(req.method)) {
    return next();
  }

  // Multipart endpoints accept image uploads via Multer
  if (req.path.startsWith('/api/settings/images/')) {
    return next();
  }

  const contentLength = Number(req.headers['content-length'] || 0);
  const hasTransferEncoding = Boolean(req.headers['transfer-encoding']);
  const hasContentType = req.headers['content-type'] !== undefined;

  if (contentLength === 0 && !hasTransferEncoding && !hasContentType) {
    return next();
  }

  if (!req.is('application/json')) {
    return res.status(415).json({
      success: false,
      message: 'Content-Type must be application/json',
    });
  }

  return next();
};
