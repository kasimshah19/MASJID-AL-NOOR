import { randomUUID } from 'node:crypto';

/**
 * Attach a unique UUID per request (req.id) and echo it in X-Request-Id for log correlation.
 */
const requestId = (req, res, next) => {
  const id = randomUUID();
  req.id = id;
  res.setHeader('X-Request-Id', id);
  next();
};

export default requestId;
