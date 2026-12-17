# Middleware Notes

- `auth.js`: `protect` (httpOnly JWT cookie + fresh DB user check), `authorize(...roles)`, and `requirePermission(...permissions)` now exist.
- `validate.js`: Reusable Zod validation middleware for `body`, `query`, and `params`.
- `notFound.js`: Forwards 404 errors including HTTP method and path.
- `errorHandler.js`: Centralized JSON error normalizer.
