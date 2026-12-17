/**
 * Reusable Zod validation middleware for req.body, req.query, and req.params.
 * Assigns parsed/coerced values back onto req and returns 400 on failure.
 */
const validate = (schemas = {}) => (req, res, next) => {
  const errors = [];
  const targets = ['params', 'query', 'body'];

  for (const target of targets) {
    const schema = schemas[target];
    if (!schema) continue;

    const result = schema.safeParse(req[target]);
    if (!result.success) {
      for (const issue of result.error.issues) {
        errors.push({
          field: issue.path.length ? issue.path.join('.') : target,
          message: issue.message,
        });
      }
      continue;
    }

    // Express 5 defines req.query as a read-only getter on IncomingMessage
    if (target === 'query') {
      Object.defineProperty(req, 'query', {
        value: result.data,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    } else {
      req[target] = result.data;
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  return next();
};

export default validate;
