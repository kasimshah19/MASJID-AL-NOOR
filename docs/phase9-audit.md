# Phase 9 Security, Production & Deployment Audit

Conducted prior to Phase 9 implementation against **MASJID AL-NOOR (مسجد النور)**.

## 1. Runtime & Core Dependency Versions

- **Node.js:** `v24.19.0`
- **Express:** `5.3.0` (`req.query` is a read-only getter on `IncomingMessage`, making `express-mongo-sanitize` incompatible without an Express 5-safe sanitizer)
- **Mongoose:** `9.13.6` (`strict: true` schemas; `autoIndex` currently defaults to `true` in production; no explicit connection timeout/pool settings in `db.js`)

## 2. Current Server Middleware Order (`server/src/app.js`)

1. `app.set('trust proxy', 1)` (production only, hardcoded `1`)
2. `app.disable('x-powered-by')`
3. `helmet()` (defaults only)
4. `cors({ origin: env.clientUrl, credentials: true })`
5. `apiLimiter` (`100` dev-raised to `500`, applied only inside `/api`)
6. `express.json({ limit: '10kb' })`
7. `express.urlencoded({ extended: true, limit: '10kb' })`
8. `cookieParser()`
9. `morgan('dev')` (dev only; no production HTTP access logger)
10. `/api` routes -> `notFound` -> `errorHandler`

## 3. Registered Routes & Guards Inventory

| Router | Route | Method | Guards & Middleware |
| :--- | :--- | :--- | :--- |
| Root | `/api/health` | `GET` | Public, `apiLimiter` |
| Auth (`/api/auth`) | `/register` | `POST` | Public, `authLimiter`, `validate` |
| Auth | `/login` | `POST` | Public, `authLimiter`, `validate` |
| Auth | `/logout` | `POST` | Public (`clearAuthCookie`) |
| Auth | `/me` | `GET` | `protect` |
| Profile (`/api/profile`) | `/` | `GET` | `protect`, `requirePasswordChangeResolved`, `requirePermission(DASHBOARD_VIEW)` |
| Profile | `/` | `PATCH` | `protect`, `requirePasswordChangeResolved`, `requirePermission(PROFILE_EDIT_OWN)`, `validate` |
| Profile | `/password` | `PATCH` | `protect`, `requirePasswordChangeResolved`, `authLimiter`, `requirePermission(PROFILE_EDIT_OWN)`, `validate` |
| Users (`/api/users`) | `/` | `GET` | `protect`, `requirePasswordChangeResolved`, `requirePermission(USERS_VIEW)`, `validate` |
| Users | `/stats` | `GET` | `protect`, `requirePasswordChangeResolved`, `requirePermission(USERS_VIEW)` |
| Users | `/` | `POST` | `protect`, `requirePasswordChangeResolved`, `requirePermission(USERS_MANAGE, ROLES_ASSIGN)`, `validate` |
| Users | `/:id` | `GET` | `protect`, `requirePasswordChangeResolved`, `requirePermission(USERS_VIEW)`, `validate` |
| Users | `/:id` | `PATCH` | `protect`, `requirePasswordChangeResolved`, `requirePermission(USERS_MANAGE)`, `validate` |
| Users | `/:id/role` | `PATCH` | `protect`, `requirePasswordChangeResolved`, `requirePermission(ROLES_ASSIGN)`, `validate` |
| Users | `/:id/status` | `PATCH` | `protect`, `requirePasswordChangeResolved`, `requirePermission(USERS_MANAGE)`, `validate` |
| Users | `/:id/reset-password` | `POST` | `protect`, `requirePasswordChangeResolved`, `requirePermission(USERS_MANAGE)`, `validate` |
| Prayer Times (`/api/prayer-times`) | `/` | `GET` | Public |
| Prayer Times | `/` | `PUT` | `protect`, `requirePasswordChangeResolved`, `requirePermission(PRAYER_UPDATE)`, `validate` |
| Prayer Times | `/:name` | `PATCH` | `protect`, `requirePasswordChangeResolved`, `requirePermission(PRAYER_UPDATE)`, `validate` |
| Announcements (`/api/announcements`) | `/` | `GET` | `optionalAuth`, `validate` |
| Announcements | `/:id` | `GET` | Public, `validate` |
| Announcements | `/` | `POST` | `protect`, `requirePasswordChangeResolved`, `requirePermission(ANNOUNCEMENT_CREATE)`, `validate` |
| Announcements | `/:id` | `PATCH` | `protect`, `requirePasswordChangeResolved`, `requirePermission(ANNOUNCEMENT_EDIT_OWN)`, `validate` (ownership checked in service) |
| Announcements | `/:id` | `DELETE` | `protect`, `requirePasswordChangeResolved`, `requirePermission(ANNOUNCEMENT_DELETE_ANY)`, `validate` |
| Settings (`/api/settings`) | `/` | `GET` | Public |
| Settings | `/admin-meta` | `GET` | `protect`, `requirePasswordChangeResolved`, `requirePermission(SETTINGS_MANAGE)` |
| Settings | `/` | `PATCH` | `protect`, `requirePasswordChangeResolved`, `requirePermission(SETTINGS_MANAGE)`, `validate` |
| Settings | `/images/:kind` | `POST` | `uploadLimiter`, `protect`, `requirePasswordChangeResolved`, `requirePermission(SETTINGS_MANAGE)`, `validate`, `uploadSingleImage` |
| Settings | `/images/:kind` | `DELETE` | `uploadLimiter`, `protect`, `requirePasswordChangeResolved`, `requirePermission(SETTINGS_MANAGE)`, `validate` |
| Dev (`/api/dev`) | `/rbac/*` | `GET` | Only mounted when `!env.isProd`; `protect`, `requirePasswordChangeResolved`, `authorize(...)` |

## 4. Environment, Logging & Static Hygiene Scans

- **Direct `process.env` reads:** Strictly confined to `server/src/config/env.js`.
- **Git `.env` history check (`git log --all -- "*.env"`):** Clean (no `.env` files committed in repository history).
- **`console.*` usage:**
  - `server/src/config/db.js`, `server/src/config/env.js`, `server/src/server.js`, `server/src/seed/seed.js` (startup/seed status — keep minimal; remove plain `console.log` noise where appropriate).
  - `[AUDIT]` entries in services (`console.info`) and 5xx logging in `server/src/middleware/errorHandler.js` (missing `X-Request-Id`).
  - `client/src/`: zero `console.*` calls, zero `localStorage`/`sessionStorage` auth storage, zero `dangerouslySetInnerHTML`.
- **`new RegExp` usage:** Only 2 occurrences (`server/src/services/users.service.js` and `server/src/services/announcements.service.js`), both wrapped in `escapeRegex(search)` to prevent ReDoS/regex injection.

## 5. Dependency Audit (`npm audit`)

- **`client/`:** `0` vulnerabilities (all severities).
- **`server/` (`npm audit`):** `2` moderate vulnerabilities in dev-only tool `nodemon` (`nodemon -> minimatch`), fixable only via semver downgrade (`nodemon@3.1.11`); **`npm audit --omit=dev`: `0` production vulnerabilities**.

## 6. Identified Gaps & Risks Addressed in Phase 9

1. **Missing Express 5 Input Sanitization & HPP/Content-Type Hardening:** No recursive `$`/`.` stripping or `__proto__`/`constructor`/`prototype` key rejection before validation; JSON routes do not reject `text/plain` with `415`; query array pollution needs safe handling/testing.
2. **Default Helmet & Single-Origin CORS:** Needs strict API CSP (`default-src 'none'`), explicit HSTS/noSniff/frameguard/referrerPolicy/CORP, comma-separated `CLIENT_URL`, exact origin match without wildcards, restricted methods/headers, and preflight cache `maxAge: 600`.
3. **Missing Tiered Rate Limiting, Per-Account Lockout & `TRUST_PROXY` Config:** Public read vs. authenticated write limiters not separated; no per-email failed-login lockout (`5` failures / 15m -> `429`); `trust proxy` hardcoded to `1` rather than `TRUST_PROXY`.
4. **Weak Production Boot & Seed Guards:** `env.js` accepts placeholder/short `JWT_SECRET` (`min 16`), `http://` `CLIENT_URL`, high `AUTH_RATE_LIMIT_MAX`, and lacks `COOKIE_MODE` (`proxy` vs. `cross-site`); `seed.js` does not refuse default `ChangeMe@123` password in production or require `CONFIRM_RESET=yes` on `seed:reset`.
5. **Error/Logging/Shutdown & DB Readiness:** 5xx logs lack `X-Request-Id` and still log raw `err` without clean prod redaction; no `morgan('combined')` in prod; no `SIGTERM`/`SIGINT` graceful shutdown; no `/api/health/ready` DB ping; `autoIndex` not disabled in production.
6. **Client Production Headers, Build Hardening & Cold-Start UX:** `client/vercel.json` lacks `/api/:path*` proxy rewrite, CSP/security headers, and asset cache headers; Vite build leaves default esbuild output without dropping console/debugger or disabling sourcemaps explicitly; `robots.txt` allows `/dashboard`/`/login` and lacks `sitemap.xml`; no `noindex` meta on auth/dashboard routes; no friendly cold-start wake-up banner (`> 4s` initial API latency).
