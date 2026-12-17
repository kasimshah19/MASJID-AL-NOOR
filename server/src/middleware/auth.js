import { COOKIE_NAME } from '../config/constants.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { clearAuthCookie } from '../utils/cookie.js';
import { verifyToken } from '../utils/token.js';

/**
 * Protect routes by verifying the httpOnly JWT cookie and loading a fresh user from DB.
 */
export const protect = async (req, res, next) => {
  const token = req.cookies?.[COOKIE_NAME];

  if (!token) {
    return next(ApiError.unauthorized('Authentication required'));
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    clearAuthCookie(res);
    return next(err);
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    clearAuthCookie(res);
    return next(ApiError.unauthorized('Session expired. Please log in again.'));
  }

  req.user = user;
  return next();
};
