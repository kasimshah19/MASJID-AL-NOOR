import ApiError from '../utils/ApiError.js';

/**
 * Catches requests to undefined routes and forwards a generic 404 ApiError
 * without reflecting internal paths or framework details.
 */
const notFound = (_req, _res, next) => {
  next(ApiError.notFound('Route not found'));
};

export default notFound;
