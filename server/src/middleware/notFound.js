import ApiError from '../utils/ApiError.js';

/**
 * Catches requests to undefined routes and forwards a 404 ApiError.
 */
const notFound = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.originalUrl}`));
};

export default notFound;
