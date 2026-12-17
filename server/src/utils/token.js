import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import ApiError from './ApiError.js';

/**
 * Sign a JWT carrying only the subject (user ID).
 * Role and email are intentionally omitted so DB changes take effect immediately.
 */
export const signToken = (userId) => {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
};

/**
 * Verify a JWT signature and expiration.
 */
export const verifyToken = (token) => {
  try {
    return jwt.verify(token, env.jwtSecret);
  } catch {
    throw ApiError.unauthorized('Session expired. Please log in again.');
  }
};
