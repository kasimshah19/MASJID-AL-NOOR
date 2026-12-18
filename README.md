# MASJID AL-NOOR (مسجد النور)

A modular Masjid Management & Information System built on the MERN stack.

## Live Deployment

- **Frontend (Vercel):** https://masjid-al-noor-dun.vercel.app/
- **Backend API (Render):** https://masjid-al-noor.onrender.com (Health Check: https://masjid-al-noor.onrender.com/api/health)

## Production & Hardening

- **Deployment Guide:** See [DEPLOYMENT.md](DEPLOYMENT.md) for the step-by-step Atlas, Render (`render.yaml`), and Vercel setup, `TRUST_PROXY` verification, custom domain notes, and rollback steps.
- **Security Policy:** See [SECURITY.md](SECURITY.md) for secret hygiene, `JWT_SECRET` & Atlas rotation, and cookie configuration.
- **Cookie Mode (`COOKIE_MODE`):** Defaults to `proxy` in production (`Vercel /api/*` rewrites -> Render with `HttpOnly`, `Secure`, `SameSite=Lax`). The legacy `cross-site` mode (`SameSite=None`) is retained as a fallback only — Safari ITP and strict Chrome privacy settings block third-party `SameSite=None` cookies.
- **Manual & Automated Security Tests:** See [docs/ROLE-TEST-SHEET.md](docs/ROLE-TEST-SHEET.md), and run:
  - `cd server && npm run test:all` (unit + all 7 functional suites)
  - `cd server && npm run test:security` (headers, CORS, NoSQL/HPP/415/413, throttle, prod guards)
  - `cd server && npm run test:matrix` (automated endpoint x role matrix + live router completeness check)
  - `cd server && npm run test:prod` (read-only live deployment verification)
  - `cd server && npm run scan:secrets` (git-tracked secret scanner)

## Tech Stack

- **Frontend:** React (Vite, JavaScript), Tailwind CSS v4 (`@tailwindcss/vite`), React Router, Axios
- **Backend:** Node.js, Express (ES Modules), Mongoose, dotenv, cors, cookie-parser, helmet, morgan, nodemon
- **Database:** MongoDB Atlas

## Folder Structure

```text
masjid-al-noor/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── api/            # Axios instance (withCredentials: true)
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── public/
│   │   │   └── dashboard/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/        # PublicLayout, AuthLayout, DashboardLayout
│   │   ├── pages/
│   │   │   ├── public/     # Home, PrayerTimes, Announcements, About, Contact
│   │   │   ├── auth/       # Login, Register
│   │   │   └── dashboard/  # admin, imam, member
│   │   ├── routes/         # AppRouter
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── index.html
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/         # db.js, env.js
│   │   ├── controllers/
│   │   ├── middleware/     # errorHandler.js, notFound.js
│   │   ├── models/
│   │   ├── routes/         # index.js (/api/health)
│   │   ├── services/
│   │   ├── utils/          # ApiError.js, asyncHandler.js
│   │   ├── validators/
│   │   ├── seed/
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

## Getting Started

### 1. Backend (`server/`)

1. Navigate to the `server` directory and install dependencies:
   ```bash
   cd server
   npm install
   ```
2. Update `server/.env` (copied from `server/.env.example`) with your MongoDB Atlas connection string:
   ```env
   MONGODB_URI=your_mongodb_atlas_connection_string_here
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
   The API will run at `http://localhost:5000` with health check at `GET http://localhost:5000/api/health`.

### 2. Frontend (`client/`)

1. Navigate to the `client` directory and install dependencies:
   ```bash
   cd client
   npm install
   ```
2. Ensure `client/.env` (copied from `client/.env.example`) contains:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   The app will run at `http://localhost:5173`.

## Phase Roadmap

- **Phase 0:** Project Setup & Monorepo Foundation
- **Phase 1:** Core Models, Seeding & Database Layer
- **Phase 2:** Authentication & Role-Based Access Control (Admin, Imam, Member)
- **Phase 3:** Prayer Times & Iqamah Schedule Management
- **Phase 4:** Announcements, Events & Jumu'ah Khutbah Info
- **Phase 5:** Donations & Zakat/Sadaqah Tracking
- **Phase 6:** Financial Ledger & Expense Reporting
- **Phase 7:** Madrasa (Classes, Students, Attendance & Teachers)
- **Phase 8:** Notifications & Community Messaging
- **Phase 9:** Testing, Hardening & Production Deployment
- **Phase 10:** Foundation Upgrade (RBAC v2, Immutable Audit Log, Soft Delete, Storage Abstraction, Migration)
- **Phase 11:** Smart Namaz v2, Calculation Modes (Aladhan + Local Adhan Fallback), Hijri Calendar & Moon Sighting, Ramadan Timings, Eid & Special Timings, Masjid TV Kiosk (`/tv`), Qibla Finder (`/qibla`), and Zakat Estimator (`/zakat`)

## Phase 1 Testing Checklist

1. **Seed Database (Idempotent)**
   - Run `cd server && npm run seed` — confirm 1 Admin user, 1 `MasjidSettings`, 6 `PrayerTime` docs, and 3 `Announcement` docs are created.
   - Run `npm run seed` a second time — confirm all items are reported as `skipped` with zero duplicates.
   - Optional reset (preserves users): `npm run seed:reset`.
2. **Start Backend & Run Smoke Tests**
   - Terminal 1: `cd server && npm run dev`
   - Terminal 2: `cd server && npm run test:smoke` — confirm all 7 checks print `PASS` and exit `0`.
   - Optional: open `server/requests/phase1.http` in VS Code REST Client to test all endpoints and validation/404 error responses.
3. **Verify Frontend Pages in Browser**
   - Terminal 3: `cd client && npm run dev`
   - Open `http://localhost:5173/`: confirm English & Arabic (`مسجد النور`) heading, tagline, welcome message, Next Upcoming Prayer card, and latest 3 announcements.
   - Open `/prayer-times`: confirm 6 prayers in 12-hour AM/PM format with the next prayer row highlighted.
   - Open `/announcements`: confirm category filters (`All`, `NOTICE`, `UPDATE`, `PROGRAM`), pinned badge, author name, and pagination controls.
   - Open `/about` and `/contact`: confirm address, phone, email, and Google Maps link/fallback.
   - Open `/dev/status` (via the footer `Dev` button in development): confirm all 4 checks (`API Health`, `Masjid Settings`, `Prayer Times`, `Announcements`) show `PASS` with HTTP status, response time, and raw JSON.

## Phase 2 Authentication

### How the Cookie Flow Works
1. `POST /api/auth/register` (always creates a `MEMBER` account) and `POST /api/auth/login` issue a signed JWT (`{ sub: userId }` only) stored in an `httpOnly` cookie named `masjid_token` (`SameSite=Lax` in development, `SameSite=None; Secure` in production).
2. Axios sends `withCredentials: true`, so the browser automatically includes `masjid_token` on requests without exposing it to JavaScript (`localStorage` and `sessionStorage` stay empty).
3. On page load, `AuthContext` calls `GET /api/auth/me` once to restore the session (`401` means guest).
4. `protect` verifies the cookie and loads a fresh active user from MongoDB on every protected request.
5. `POST /api/auth/logout` clears the cookie using matching cookie attributes.

### Auth Environment Variables (`server/.env`)
- `JWT_SECRET`: Signing secret (minimum 16 characters).
- `JWT_EXPIRES_IN`: Token and cookie lifetime (default `7d`).
- `AUTH_RATE_LIMIT_MAX`: Max login/register requests per 15 minutes per IP (`100` in development for testing, **must be `10` in production**).

## Phase 2 Testing Checklist

1. **Automated API Smoke Tests**
   - Ensure the backend is running (`cd server && npm run dev`).
   - Run `cd server && npm run test:smoke` (Phase 1) and `npm run test:auth` (Phase 2). Confirm all checks print `PASS`.
   - Optional: run `server/requests/phase2.http` in VS Code REST Client.
2. **Manual Browser Verification**
   - Register a new account at `/register` → confirm auto-login and redirect to `/dashboard/member`.
   - Refresh the browser page → confirm you remain logged in (`GET /api/auth/me` restores the session).
   - Open DevTools → **Application → Cookies** → confirm `masjid_token` has `HttpOnly` checked, and **Local Storage** is empty.
   - Visit `/login` or `/register` while logged in → confirm automatic redirect back to your dashboard.
   - Click **Logout** → confirm redirect to `/` and navbar shows **Login** and **Register**.
   - Visit `/dashboard/member` while logged out → confirm redirect to `/login`; log in again and confirm redirect back to `/dashboard/member`.
   - Log out and log in with the seeded Admin account → confirm redirect to `/dashboard/admin`.
   - Visit `/dev/status` and `/dev/auth` (via the dev footer) to inspect live auth diagnostics.

## Phase 3 RBAC

### Permission Matrix (`server/src/config/permissions.js`)

| Permission | ADMIN | IMAM | MEMBER |
| :--- | :---: | :---: | :---: |
| `DASHBOARD_VIEW` | ✓ | ✓ | ✓ |
| `PROFILE_EDIT_OWN` | ✓ | ✓ | ✓ |
| `PRAYER_VIEW` | ✓ | ✓ | ✓ |
| `PRAYER_UPDATE` | ✓ | ✓ | ✗ |
| `ANNOUNCEMENT_CREATE` | ✓ | ✓ | ✗ |
| `ANNOUNCEMENT_EDIT_OWN` | ✓ | ✓ | ✗ |
| `ANNOUNCEMENT_EDIT_ANY` | ✓ | ✗ | ✗ |
| `ANNOUNCEMENT_DELETE_ANY` | ✓ | ✗ | ✗ |
| `USERS_VIEW` | ✓ | ✗ | ✗ |
| `USERS_MANAGE` | ✓ | ✗ | ✗ |
| `ROLES_ASSIGN` | ✓ | ✗ | ✗ |
| `SETTINGS_MANAGE` | ✓ | ✗ | ✗ |

### Adding a New Permission or Role
1. **Backend:** Add the key to `PERMISSIONS` and assign it in `ROLE_PERMISSIONS` inside `server/src/config/permissions.js`. Protect routes with `requirePermission(PERMISSIONS.YOUR_KEY)` (after `protect`).
2. **New Role:** Add the role to `ROLES` in `server/src/config/constants.js`, add its permissions in `ROLE_PERMISSIONS`, and update `getDashboardPath` / `AppRouter.jsx` if it has a dedicated dashboard route.
3. **Frontend UI:** Mirror only the permission string constant in `client/src/config/permissions.js` and wrap UI elements with `<Can permission={...}>` or routes with `<RoleRoute allowedRoles={[...]} />`. Real enforcement always happens on the server.

## Phase 3 Testing Checklist

1. **Automated API & RBAC Smoke Tests**
   - Ensure the backend is running (`cd server && npm run dev`).
   - Run `cd server && npm run test:smoke`, `npm run test:auth`, and `npm run test:rbac`. All checks must print `PASS`.
   - Optional: walk through `server/requests/phase3.http` in VS Code REST Client.
2. **Manual Browser Verification**
   - Log in as Admin (`admin@masjidalnoor.com`), open **Users** (`/dashboard/admin/users`), and promote a Member account to **IMAM**.
   - Log in as that Imam (in a private window) → confirm the sidebar shows **Prayer Times** and **Announcements** (not **Users** or **Masjid Settings**).
   - Visit `/dashboard/admin` as Imam → confirm the **403 Access Denied** page renders.
   - Log in as a Member and visit `/dashboard/admin` → confirm the **403 Access Denied** page renders.
   - As Admin, deactivate a Member in `/dashboard/admin/users` → confirm that Member's next protected request logs them out (`401`).
   - Visit `/dev/rbac` as Guest, Member, Imam, and Admin and run all 4 probes to confirm each shows `PASS`.

## Phase 5 Prayer Times

### Endpoints

| Method | Path | Access | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/prayer-times` | Public | Sorted prayers, `nextPrayer` countdown data, `serverTime`, `timeZone`, `isFriday`, `lastUpdatedAt`, `lastUpdatedBy`. `Cache-Control: no-cache`. |
| `PUT` | `/api/prayer-times` | `PRAYER_UPDATE` (Imam, Admin) | Atomic bulk update of all 6 prayers (`FAJR`, `ZUHR`, `ASR`, `MAGHRIB`, `ISHA`, `JUMMAH`) via `bulkWrite`. |
| `PATCH` | `/api/prayer-times/:name` | `PRAYER_UPDATE` (Imam, Admin) | Single prayer update by case-insensitive prayer name. |

### Validation & Schedule Rules
- All times are stored as `"HH:mm"` 24-hour strings in the local masjid timezone (`TZ`, default `Asia/Kolkata`).
- For each prayer, `jamaatTime` must be at or after `azaanTime` on the same day. Cross-prayer ordering (e.g. Zuhr after Fajr) is intentionally not enforced to accommodate custom local schedules.
- Bulk `PUT` requires all 6 `PRAYER_NAMES` exactly once with no unknown fields; errors use field paths such as `prayers.2.jamaatTime`.
- `getNextPrayer` evaluates today's jamaat times (`JUMMAH` replaces `ZUHR` on Fridays in `TZ`). If all today's jamaat times have passed (including exact match at current second), it returns tomorrow's `FAJR` (`isTomorrow: true`).
- `TZ` environment variable configures the masjid timezone (default `Asia/Kolkata`).

## Phase 5 Testing Checklist

1. **Backend Unit & API Smoke Tests**
   - `cd server && npm run test:unit` (pure `prayerSchedule.js` unit tests).
   - Ensure the backend is running (`cd server && npm run dev`), then run `npm run test:smoke`, `npm run test:auth`, `npm run test:rbac`, and `npm run test:prayer` (restores original timings afterward).
2. **Frontend Unit & Component Tests**
   - `cd client && npm run test`, `npm run lint`, `npm run build`.
3. **Manual Browser Verification**
   - Visit `/` and `/prayer-times` → verify live `nextPrayer` countdown, today's date, Friday Jummah behavior, and print layout.
   - Log in as Imam or Admin → open `/dashboard/prayer-times`, test inline validation (`jamaat < azaan`), unsaved-changes guard modal, save an update, verify on `/prayer-times` after refresh, and restore original times.
   - Log in as Member → confirm `/dashboard/prayer-times` renders `403 Access Denied` and dashboard card hides the edit link.
   - Visit `/dev/status` and `/dev/rbac` → verify extended prayer metadata and safe `PATCH`/`PUT` RBAC probes across Guest, Member, Imam, and Admin.

## Phase 6 Announcements

### Endpoints

| Method | Path | Access | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/announcements` | Public (`optionalAuth`) | Supports `page`, `limit`, `category`, escaped-regex `search`, `upcoming`, `sort` (`latest`/`eventDate`), and authenticated `mine=true` (ignored for guests). `Cache-Control: no-cache`. |
| `GET` | `/api/announcements/:id` | Public | Returns full announcement with author `name` only. `Cache-Control: no-cache`. |
| `POST` | `/api/announcements` | `ANNOUNCEMENT_CREATE` (Imam, Admin) | Forces `author` to the authenticated user. |
| `PATCH` | `/api/announcements/:id` | `ANNOUNCEMENT_EDIT_OWN` (Imam, Admin) | Admin edits any; Imam edits own only (`403` otherwise). No-op skips write & audit log. |
| `DELETE` | `/api/announcements/:id` | `ANNOUNCEMENT_DELETE_ANY` (Admin) | Hard delete. Imam receives `403`. |

### Ownership & Content Safety
- **Ownership RBAC:** `ANNOUNCEMENT_EDIT_OWN` (Admin, Imam) + `ANNOUNCEMENT_EDIT_ANY` (Admin). Service verifies `ANNOUNCEMENT_EDIT_ANY` or `announcement.author === req.user._id`.
- **Plain-Text Content Decision:** Announcement content is stored and returned verbatim as plain text and rendered only via React text nodes (`whitespace-pre-wrap`, zero `dangerouslySetInnerHTML`) so scripts or HTML markup are displayed safely without corrupting legitimate text.

## Phase 6 Testing Checklist

1. **Backend Smoke Tests**
   - Ensure the backend is running (`cd server && npm run dev`).
   - Run `npm run test:smoke`, `npm run test:auth`, `npm run test:rbac`, `npm run test:prayer`, and `npm run test:announcements` (creates and cleans up test announcements).
2. **Frontend Unit & Component Tests**
   - `cd client && npm run test`, `npm run lint`, `npm run build`.
3. **Manual Browser Verification**
   - Visit `/`, `/announcements`, and `/announcements/:id` → test search, category chips, upcoming toggle, URL query sync, and detail view.
   - Log in as Imam → create, pin, edit own post (confirm no Delete button and other authors' posts cannot be edited), test unsaved-changes guard.
   - Log in as Admin → edit any post, delete via ConfirmModal, confirm XSS payload renders literally as plain text.
   - Log in as Member → confirm `/dashboard/announcements` renders `403 Access Denied` and dashboard shows read-only latest announcements.

## Phase 7 Public Website and Settings

### Design & Performance Decisions
- **Typography & Visual Language:** Pairs **Playfair Display** (headings) with **Inter** (body) and **Amiri** (Arabic with `dir="rtl"`), warm gold ornament dividers, glassmorphic dark-emerald overlays, and CSS + `IntersectionObserver` scroll reveals disabled cleanly under `prefers-reduced-motion`.
- **Hero & Default Imagery:** Renders `settings.heroImageUrl` (with `fetchPriority="high"` and no lazy loading) or falls back to [hero-default.svg](client/public/images/hero-default.svg) and [masjid-default.svg](client/public/images/masjid-default.svg). To replace the default hero graphic later without Cloudinary, overwrite `client/public/images/hero-default.svg` (or upload via Admin Settings once Cloudinary is configured).
- **Google Maps Embed Instructions:** Only `https://www.google.com/maps/embed?...` URLs render inside a sandboxed `<iframe>`; any other official Google Maps URL renders a safe `"Open in Google Maps"` link (`rel="noopener noreferrer"`). Copy only the `src` attribute from **Google Maps → Share → Embed a map**.
- **Cloudinary Setup (Optional):** Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to `server/.env`. Without them, the server starts normally and responds `503` on image upload while the Dashboard displays a disabled-upload notice.

### Settings Endpoints

| Method | Path | Access | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/settings` | Public | `Cache-Control: public, max-age=60`, `updatedBy` name only, never exposes `imagePublicIds` or `uploadsEnabled`. |
| `GET` | `/api/settings/admin-meta` | `SETTINGS_MANAGE` (Admin) | Returns `{ uploadsEnabled }`. |
| `PATCH` | `/api/settings` | `SETTINGS_MANAGE` (Admin) | Validates strict text, phone, email, social `https://` hosts, and Google Maps URLs (`heroImageUrl`/`photoUrl` blocked here). |
| `POST` | `/api/settings/images/:kind` | `SETTINGS_MANAGE` (Admin) | `kind`: `hero` or `photo`. Max 5 MB JPEG/PNG/WebP verified by magic bytes; uploads to Cloudinary (`masjid-al-noor` folder) and deletes prior asset best-effort. |
| `DELETE` | `/api/settings/images/:kind` | `SETTINGS_MANAGE` (Admin) | Clears custom image in DB & Cloudinary so public site reverts to bundled defaults. |

## Phase 7 Testing Checklist

1. **Backend Smoke Suite:** Ensure the backend is running, then run `cd server && npm run test:unit && npm run test:smoke && npm run test:auth && npm run test:rbac && npm run test:prayer && npm run test:announcements && npm run test:settings`.
2. **Frontend Tests & Build:** `cd client && npm run test && npm run lint && npm run build`.
3. **Responsive Overflow & Screenshot Check (one-time browser install):**
   - `cd client && npx playwright install chromium`
   - With both servers running, run `cd client && npm run test:responsive` and review generated screenshots in `client/screenshots/`.
4. **Manual Browser & Lighthouse Check:** Verify Hero (`100svh`), transparent-to-solid navbar, mobile drawer (`Escape` + focus trap), Contact map behavior, Admin edits on `/dashboard/settings`, Imam/Member `403`, and Mobile Lighthouse scores on Home.

## Phase 8 Profile and User Management

### Profile & User Endpoints

| Method | Path | Access | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/profile` | `DASHBOARD_VIEW` | Returns own user with `createdAt`, `lastLoginAt`, `role`, and computed `permissions`. |
| `PATCH` | `/api/profile` | `PROFILE_EDIT_OWN` | Updates own `name` and/or `phone`. Rejects `email`, `role`, `isActive` (`400`). No-op skips DB write & audit log. |
| `PATCH` | `/api/profile/password` | `PROFILE_EDIT_OWN` | Rate-limited (`authLimiter`). Verifies `currentPassword` (returns `400` inline error without logout), clears `mustChangePassword`, sets `passwordChangedAt`, and re-issues auth cookie. |
| `POST` | `/api/users` | `USERS_MANAGE` + `ROLES_ASSIGN` | Admin creates user with server-generated 12-char temporary password (`Cache-Control: no-store`, shown once, `mustChangePassword: true`). |
| `GET` | `/api/users` | `USERS_VIEW` | Supports whitelisted sorting (`createdAt`, `name`, `role`, `lastLoginAt`) + search/filter/pagination. |
| `GET` | `/api/users/:id` | `USERS_VIEW` | Includes `announcementsCount`, `lastLoginAt`, `passwordChangedAt`, `mustChangePassword`. |
| `PATCH` | `/api/users/:id` | `USERS_MANAGE` | Edits target `name`/`phone`. Email and role cannot be edited here. |
| `POST` | `/api/users/:id/reset-password` | `USERS_MANAGE` | Resets another user's password (`400` for own ID), sets `passwordChangedAt` + `mustChangePassword: true`, and returns temporary password once (`Cache-Control: no-store`). |

### Session Invalidation & Temporary Password Security
- **Stateless JWT Session Invalidation:** `User.passwordChangedAt` is stamped inside the `pre('save')` password hook whenever an existing account's password changes or is reset. `protect` compares JWT `iat` (seconds) against `Math.floor(passwordChangedAt.getTime() / 1000)` on every request so older sessions across all other browsers/devices receive `401`, while a password change from the active device issues a fresh cookie seamlessly.
- **Temporary Password Onboarding:** Generated exclusively with `crypto.randomInt` (12 chars, excluding ambiguous glyphs `0/O/o/1/l/I`), never logged or stored in plaintext. Accounts with `mustChangePassword: true` receive `403 PASSWORD_CHANGE_REQUIRED` on protected APIs (except `/api/auth/me`, `/api/auth/logout`, `/api/profile/password`) and are isolated to `/dashboard/profile?force=1` until rotated.

## Phase 8 Testing Checklist

1. **Backend Unit & Smoke Suites:**
   - Ensure backend is running (`cd server && npm run dev`).
   - Run `npm run test:unit`, `npm run test:smoke`, `npm run test:auth`, `npm run test:rbac`, `npm run test:prayer`, `npm run test:announcements`, `npm run test:settings`, and `npm run test:profile`.
2. **Frontend Tests, Lint & Build:**
   - `cd client && npm run lint && npm run test && npm run build`.
   - With both servers running, verify responsiveness (`npm run test:responsive`) across `320px–1440px`.
3. **Manual Multi-Window Browser Flow:**
   - Log in as the same user in two windows → change password in Window A → confirm Window B logs out on next protected action while Window A stays authenticated.
   - As Admin, create a user on `/dashboard/admin/users` → copy the one-time temporary password → log in as that user in Incognito → verify forced redirect to `/dashboard/profile?force=1` and unlock to role dashboard after setting a new password.
   - Reset that user's password as Admin and verify the active session invalidates (`401`).

---

## Phase 10 Foundation (RBAC v2, Audit Log, Soft Delete, Storage, Migration)

### 1. Permission Naming & Old → New Mapping
Permissions follow `<resource>.<action>` lowercase dot-notation:

| Old Constant (Phase 9) | Phase 10 Constant (`PERMISSIONS.*`) | String Value |
| :--- | :--- | :--- |
| `DASHBOARD_VIEW` | `DASHBOARD_VIEW` | `dashboard.view` |
| `PROFILE_EDIT_OWN` | `PROFILE_UPDATE_OWN` | `profile.update_own` |
| `PRAYER_VIEW` | `PRAYERS_READ` | `prayers.read` |
| `PRAYER_UPDATE` | `PRAYERS_UPDATE` | `prayers.update` |
| `ANNOUNCEMENT_CREATE` | `ANNOUNCEMENTS_CREATE` | `announcements.create` |
| `ANNOUNCEMENT_EDIT_OWN` | `ANNOUNCEMENTS_UPDATE_OWN` | `announcements.update_own` |
| `ANNOUNCEMENT_EDIT_ANY` | `ANNOUNCEMENTS_UPDATE_ANY` | `announcements.update_any` |
| `ANNOUNCEMENT_DELETE_ANY` | `ANNOUNCEMENTS_DELETE_ANY` | `announcements.delete_any` |
| *(new)* | `ANNOUNCEMENTS_RESTORE` | `announcements.restore` |
| `USERS_VIEW` | `USERS_READ` | `users.read` |
| `USERS_MANAGE` | `USERS_CREATE`, `USERS_UPDATE`, `USERS_DEACTIVATE`, `USERS_RESET_PASSWORD` | `users.create`, `users.update`, `users.deactivate`, `users.reset_password` |
| `ROLES_ASSIGN` | `USERS_ASSIGN_ROLES` | `users.assign_roles` |
| *(new)* | `ROLES_READ` | `roles.read` |
| `SETTINGS_MANAGE` | `SETTINGS_MANAGE` | `settings.manage` |
| *(new)* | `AUDIT_LOGS_READ` | `audit_logs.read` |

Check backend/frontend constant parity anytime via:
```bash
cd client && npm run check:permissions
```

### 2. Multi-Role Model & Step-by-Step Guide to Adding Permissions / Roles
- **9 System Roles:** `ADMIN`, `IMAM`, `COMMITTEE`, `TREASURER`, `AUDITOR`, `TEACHER`, `VOLUNTEER`, `PARENT`, `MEMBER`. `MEMBER` is the permanent base role and cannot be removed.
- **Multi-Role Union:** `User.roles[]` stores assigned keys; effective permissions are the **union** across all assigned roles computed by `src/lib/access.js` (`protect` attaches `permissions` per request; JWTs stay minimal `{ sub }`).
- **Legacy Mirror:** `User.role` and `PATCH /api/users/:id/role` are `@deprecated` mirrors kept until Phase 24. Prefer `PUT /api/users/:id/roles`.
- **Adding a Permission:**
  1. Add the `<resource>.<action>` entry in `server/src/config/permissions.js` AND `client/src/config/permissions.js`.
  2. Assign it to appropriate roles in `server/src/config/rbac.catalog.js`.
  3. Verify `npm --prefix client run check:permissions` and run `npm --prefix server run rbac:sync`.
- **Adding a Role:** Add key to `server/src/config/constants.js` + `client/src/config/permissions.js`, define `{ key, name, description, priority, permissions }` in `server/src/config/rbac.catalog.js`, add badge styling in `RoleBadge.jsx`, and run `npm --prefix server run rbac:sync`.

### 3. Immutable Audit Log
- `AuditLog` stores `{ actor, actorName, actorRoles, action, entityType, entityId, outcome, metadata, ip, userAgent, requestId, createdAt }`.
- Mongoose pre-hooks block `update*`, `delete*`, `findOneAndUpdate`, `findOneAndDelete`, and saving existing documents.
- **Never Stored:** passwords, temporary passwords, bcrypt hashes, JWT tokens, cookies, full request bodies, email addresses, or phone numbers (`auth.login_failed` stores only IP + `requestId`).

### 4. Soft Delete (`Announcement`)
- `server/src/models/plugins/softDelete.js` adds `deletedAt` and `deletedBy`, automatically filters non-deleted rows across `find`, `findOne`, `findOneAndUpdate`, `countDocuments`, `update*`, and `aggregate`, and exposes `.withDeleted()`, `.onlyDeleted()`, `.softDelete(actorId)`, and `.restore()`.
- `DELETE /api/announcements/:id` soft-deletes items; `GET /api/announcements/trash` and `POST /api/announcements/:id/restore` (`announcements.restore`) allow admin recovery.

### 5. File Storage Providers (`server/src/services/storage/`)
- `STORAGE_PROVIDER` accepts `cloudinary`, `memory` (dev/tests only — refused in production), or `none` (defaults to `cloudinary` when all `CLOUDINARY_*` env vars are set).
- `StoredFile` tracks `key`, `provider`, `url` (public only), `kind`, `visibility` (`public`/`private`), `mimeType` (magic-byte verified), `size`, `uploadedBy`, `entityType`, `entityId`, and `deletedAt`.

### 6. Migrations (`docs/MIGRATIONS.md`)
- Preview: `cd server && npm run migrate:up -- --dry-run`
- Apply (dev): `cd server && npm run migrate:up`
- Apply (prod, after `mongodump`): `CONFIRM_MIGRATE=yes npm run migrate:up`
- Status: `cd server && npm run migrate:status`
- Full details & rollback guide: [docs/MIGRATIONS.md](docs/MIGRATIONS.md)

---

## Phase 11 Smart Namaz v2 & Islamic Tools

### Feature Map & Schedule Resolution
- **Public Pages:** Enhanced `/prayer-times` (date navigator, Sunrise/Ishraq/Zawal/Sunset & forbidden buffers, Notices banner, Monthly printable A4 timetable), `/ramadan`, `/hijri-calendar` (`Expected` vs `Confirmed`, Maghrib day rollover on live views), `/qibla` (client-side), `/zakat` (client-side), and `/tv` (standalone kiosk layout).
- **Dashboard (`Dashboard → Prayer Times` tabs):** `Timings` (`MANUAL` edit + `AUTO` Jumu'ah-only mode), `Settings & Mode` (coordinates, Karachi/Hanafi config, 7-day preview, Imam verification gate), `Date Overrides`, `Moon Confirmations`, and `Eid Timings`.
- **Resolution Priority:** Per prayer per date: **Date Override > (`AUTO`: Calculated + Azaan Offset & Jamaat Rule) > Manual Default (`PrayerTime`)**. Friday replaces `ZUHR` with `JUMMAH` sessions (up to 3).
- **Aladhan Usage & Local Fallback:** Monthly calculations fetch Aladhan (`ALADHAN_BASE_URL`, 1 retry, single-flight coalesced, persisted in `PrayerCalcCache` by parameter hash) and fall back transparently to the local `adhan` library with directional second rounding.

### Mode Behavior & Imam Verification Workflow
1. After migration `002-prayer-v2`, `PrayerSettings.mode` starts in **`MANUAL`** (preserving all existing schedules).
2. An Admin/Imam (`prayers.configure`) sets exact coordinates, method, Asr school, offsets (`0..+30m` only), Jamaat rules, and Ramadan/forbidden windows, reviews the 7-day draft preview against printed timetables, and completes [docs/IMAM-VERIFICATION.md](docs/IMAM-VERIFICATION.md).
3. An Imam/Admin (`prayers.verify`) clicks **Mark as Verified by Imam**, stamping a SHA-256 fingerprint of calculation-sensitive fields. Editing any of those fields automatically invalidates verification.
4. Switching to **`AUTO`** requires coordinates, a valid verification fingerprint, and a healthy monthly calculation (`409` otherwise). Public pages never claim `"Verified by Imam"` unless `mode === AUTO` and verification is valid.

### Phase 11 API Endpoints

| Method | Path | Access | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/prayer-times` | Public | Phase 5 payload + `mode`, `calculationInfo`, `sunrise`, `sunset`, `hijri`, `notices`, `jummahSessions`, `ramadan`, `specialToday`. `ETag` + `304`. |
| `GET` | `/api/prayer-times/schedule` | Public | Single resolved date (`?date=YYYY-MM-DD`, bounded `[today - 24m, today + 14m]`). |
| `GET` | `/api/prayer-times/schedule/month` | Public | All days in `?year=&month=` resolved for the printable timetable. |
| `GET` | `/api/ramadan` | Public | `?hijriYear=` Ramadan Sehri/Iftar/Taraweeh schedule (`CONFIRMED` vs `EXPECTED`). |
| `GET` | `/api/calendar/hijri` | Public | Monthly Gregorian-to-Hijri grid with `Expected`/`Confirmed` flags & events. |
| `GET` | `/api/calendar/hijri/today` | Public | Live Hijri date with after-Maghrib rollover. |
| `GET` | `/api/special-timings` | Public | `PUBLISHED` Eid ul-Fitr & Eid ul-Adha timings with resolved date status. |
| `GET` | `/api/display/tv` | Public | Compact `<20 KB` TV signage payload (`serverTime`, schedule, countdown, notices, 5 excerpts, `ETag`/`304`). |
| `GET`/`PATCH` | `/api/prayer-settings` | `prayers.configure` | Read/update location, method, school, offsets, Jamaat rules, Ramadan, forbidden windows. |
| `POST` | `/api/prayer-settings/preview` | `prayers.configure` | Non-persisted 7–14 day draft resolution preview. |
| `POST` | `/api/prayer-settings/verify` | `prayers.verify` | Stamps Imam verification for the current settings fingerprint. |
| `PATCH` | `/api/prayer-settings/mode` | `prayers.configure` | Switch between `MANUAL` and `AUTO` (gated). |
| `GET`/`POST`/`PATCH`/`DELETE` | `/api/prayer-overrides[/:id]` | `prayers.update` | Paginated date-range overrides (`409` on overlap; Rules 1 & 3 enforced). |
| `GET`/`PUT`/`DELETE` | `/api/calendar/confirmations/:y/:m` | `calendar.confirm_dates` | Moon-sighting month starts (`+/-3` days drift, 29/30-day length consistency). |
| `GET`/`PUT`/`DELETE` | `/api/special-timings[...]` | `special_timings.manage` | Eid Draft/Published sessions bounded between sunrise buffer & Dhuhr. |

### Adding or Enabling a Hijri Event
- Edit [server/src/config/hijriEvents.js](server/src/config/hijriEvents.js) and add `{ month, day, key, label, kind, enabled, needsImamReview }` (neutral descriptive labels only — never religious text). Disputed observances stay `enabled: false` unless explicitly approved by the Imam.

### New Phase 11 Permissions (`ADMIN` & `IMAM`)
- `prayers.configure` — configure coordinates, method, school, precaution offsets, Jamaat rules, Ramadan rules, and forbidden windows
- `prayers.verify` — mark current calculation settings as verified by Imam (`AUTO` gate)
- `calendar.confirm_dates` — confirm/clear local moon-sighting month starts
- `special_timings.manage` — manage Eid / special congregation timings

### Phase 11 Testing Checklist
- **Server (`cd server`):** `npm run test:unit`, `npm run test:all` (includes `test:prayer`, `test:prayerv2`, `test:calendar`, `test:tv`, `test:rbac2`, `test:audit`, plus prior suites), `npm run test:security`, `npm run test:matrix`
- **Client (`cd client`):** `npm run check:permissions`, `npm run test`, `npm run lint`, `npm run build`, `npm run test:responsive`
