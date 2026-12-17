# Middleware Notes

- `auth.js`: `protect` verifies the httpOnly JWT cookie and loads the user from MongoDB.
- `validate.js`: Reusable Zod validation middleware for `body`, `query`, and `params`.
- `notFound.js`: Forwards 404 errors including HTTP method and path.
- `errorHandler.js`: Centralized JSON error normalizer.
- **Upcoming (Phase 3):** `authorize(...roles)` RBAC middleware will be added here.
