# Middleware Notes

- `validate.js`: Reusable Zod validation middleware for `body`, `query`, and `params`.
- `notFound.js`: Forwards 404 errors including HTTP method and path.
- `errorHandler.js`: Centralized JSON error normalizer.
- **Upcoming (Phase 2 & Phase 3):** `protect` (JWT authentication) and `authorize(...roles)` (RBAC) middleware will be added here and are intentionally not enabled yet in Phase 1.
