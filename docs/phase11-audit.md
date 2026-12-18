# Phase 11 Codebase Audit — Smart Namaz v2 & Islamic Tools

Generated prior to Phase 11 implementation (`MASJID AL-NOOR / مسجد النور`).

---

## 1. Existing Prayer Model, Schedule Utils & API

### 1.1 `PrayerTime` Model (`server/src/models/PrayerTime.js`)
- Fields: `name` (`FAJR | ZUHR | ASR | MAGHRIB | ISHA | JUMMAH`, unique), `azaanTime` (`HH:mm`), `jamaatTime` (`HH:mm`), `order` (`1..6`), `updatedBy` (`ObjectId` ref `User`), `timestamps: true`, `strict: true`.
- Phase 11 addition: optional `khutbahTime` (`HH:mm`, valid on `JUMMAH` only) to support Jumu'ah khutbah times alongside extra Jumu'ah sessions stored on `PrayerSettings`.

### 1.2 `getNextPrayer` & Timezone Helpers (`server/src/utils/prayerSchedule.js`)
- Uses `Intl.DateTimeFormat` with `hourCycle: 'h23'` and `timeZone` (`env.tz`, `Asia/Kolkata`) to extract `weekday`, `isFriday`, `dateISO`, and `nowSeconds`.
- Replaces `ZUHR` with `JUMMAH` on Fridays (`isFriday && name === PRAYERS.ZUHR`).
- Exact Jamaat match (`jamaatSeconds <= nowSeconds`) counts as already passed.
- **Limitation for Phase 11:** Currently wraps to `byName.get(PRAYERS.FAJR)` from *today's* prayer array when Isha has passed. Phase 11 must extend `getNextPrayer` to accept an optional `resolveForDate` callback (or tomorrow's resolved prayers) so after Isha it returns **tomorrow's** resolved Fajr while keeping existing single-array callers & Phase 5 unit tests backward compatible.

### 1.3 `/api/prayer-times` Flow (`routes`, `controller`, `service`, `validator`)
- Routes ([prayerTimes.routes.js](file:///d:/MASJID%20AL-NOOR/server/src/routes/prayerTimes.routes.js)):
  - `GET /api/prayer-times` (`publicReadLimiter`)
  - `PUT /api/prayer-times` (`protect`, `requirePasswordChangeResolved`, `authenticatedWriteLimiter`, `requirePermission(PRAYERS_UPDATE)`, `bulkUpdatePrayerTimesSchema`)
  - `PATCH /api/prayer-times/:name` (same guards + `prayerNameParamSchema`, `updatePrayerTimeSchema`)
- Controller ([prayerTimes.controller.js](file:///d:/MASJID%20AL-NOOR/server/src/controllers/prayerTimes.controller.js)): sets `Cache-Control: no-cache` on public `GET`, no `ETag` / `304` handling yet.
- Service ([prayerTimes.service.js](file:///d:/MASJID%20AL-NOOR/server/src/services/prayerTimes.service.js)): returns `{ prayers, nextPrayer, serverTime, timeZone, isFriday, lastUpdatedAt, lastUpdatedBy }`.
- Validator ([prayerTime.validator.js](file:///d:/MASJID%20AL-NOOR/server/src/validators/prayerTime.validator.js)): currently only validates `HH:mm` syntax and `jamaatTime >= azaanTime` — no Islamic window checks (Sunrise, Zawal, Asr, Maghrib/Sunset, Isha <= 23:59, Jumu'ah >= Dhuhr), no AUTO mode 409 lock for the five daily prayers, and no coordinate-based azaan-before-start rejection.

### 1.4 Rate Limiter Interaction (`server/src/middleware/rateLimiters.js`)
- `publicReadLimiter` allows `300` requests per `15` minutes in production (`env.publicRateLimitMax`).
- `generalApiLimiter` allows `100` requests per `15` minutes and explicitly skips `GET /settings`, `GET /prayer-times`, and `GET /announcements*` via `PUBLIC_GET_PATHS`.
- **Action needed:** Phase 11 public `GET` endpoints (`/prayer-times/schedule*`, `/ramadan`, `/calendar/hijri*`, `/special-timings`, `/display/tv`) MUST also be skipped in `generalApiLimiter` so they are governed solely by `publicReadLimiter` (`300 / 15m`) instead of the `100 / 15m` fallback limit. (A `/tv` client polling once per 60s uses ~15 requests per 15 minutes.)

---

## 2. Frontend Timer, Public Pages & Deployment Headers

### 2.1 `useCountdown` (`client/src/hooks/useCountdown.js`)
- Uses `performance.now()` deltas anchored to server-provided `secondsUntil` (never device wall clock for duration), pauses when `document.hidden`, and calls `onRefetch` when visible again or at `0`.
- Phase 11 can reuse `useCountdown` directly and add `useServerClock` using the same `serverTime` + `performance.now()` delta technique for `/tv`.

### 2.2 `Home.jsx` & `PrayerTimes.jsx` (`client/src/pages/public/`)
- [Home.jsx](file:///d:/MASJID%20AL-NOOR/client/src/pages/public/Home.jsx) consumes `PublicLayout` outlet context (`settings`, `prayerData`) and shows the compact next-prayer card and 5-row daily table (`DAILY_PRAYER_ORDER`, Friday Jumu'ah swap).
- [PrayerTimes.jsx](file:///d:/MASJID%20AL-NOOR/client/src/pages/public/PrayerTimes.jsx) renders today's 6 prayers (`PrayerScheduleTable`), countdown card, Friday banner, and basic `window.print()`. No date navigator, sunrise/ishraq/zawal/sunset/forbidden blocks, Hijri date, notices, monthly printable timetable, Ramadan card, or calculation info line yet.
- [PublicLayout.jsx](file:///d:/MASJID%20AL-NOOR/client/src/layouts/PublicLayout.jsx) uses a flat 5-link `PUBLIC_NAV_ITEMS` bar — needs accessible "Islamic Tools" dropdown (`Qibla`, `Zakat`, `Hijri Calendar`, `Ramadan`) with keyboard & mobile drawer support, plus footer links.

### 2.3 `client/vercel.json`, `robots.txt` & `sitemap.xml`
- [client/vercel.json](file:///d:/MASJID%20AL-NOOR/client/vercel.json) currently sets `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Phase 11 requires `geolocation=(self), accelerometer=(self), gyroscope=(self), magnetometer=(self), screen-wake-lock=(self), fullscreen=(self)` while keeping `camera=()` and `microphone=()` disabled and keeping CSP `connect-src 'self'`.
- [client/public/robots.txt](file:///d:/MASJID%20AL-NOOR/client/public/robots.txt) currently disallows `/dashboard`, `/login`, `/register`, `/dev`; Phase 11 adds `Disallow: /tv`.
- [client/public/sitemap.xml](file:///d:/MASJID%20AL-NOOR/client/public/sitemap.xml) needs `/ramadan`, `/hijri-calendar`, `/qibla`, and `/zakat`.

---

## 3. RBAC Permissions Catalog & `test:matrix`

### 3.1 Permissions (`server/src/config/permissions.js` & `client/src/config/permissions.js`)
- Currently `18` dot-notation permissions checked in sync by `scripts/check-permissions-sync.mjs`.
- Phase 11 adds `4` permissions (`prayers.configure`, `prayers.verify`, `calendar.confirm_dates`, `special_timings.manage`) -> `22` total, assigned to both `ADMIN` and `IMAM` in `rbac.catalog.js` and `Role` DB via `syncRbac()` & Migration `002`.
- Adds `10` `AUDIT_ACTIONS` entries in `constants.js`.

### 3.2 `test:matrix` (`server/scripts/rbac.matrix.test.js`)
- Uses `listRegisteredApiRoutes()` from `server/src/routes/index.js` and fails if any registered route lacks a matrix row (`38` routes x `6` roles = `228` cells currently).
- Every new Phase 11 public and protected route must get a corresponding `ROUTE_MATRIX` row covering `GUEST`, `MEMBER`, `IMAM`, `AUDITOR`, `IMAM_AUDITOR`, and `ADMIN`.

---

## 4. Existing Tests Asserting `/prayer-times` Shape or Guards

### Server Tests
- [server/scripts/smoke.test.js](file:///d:/MASJID%20AL-NOOR/server/scripts/smoke.test.js): asserts `prayers` length `6`, order `FAJR..JUMMAH`, `TIME_24H_REGEX`, and `nextPrayer.name` / `secondsUntil`.
- [server/scripts/prayer.smoke.test.js](file:///d:/MASJID%20AL-NOOR/server/scripts/prayer.smoke.test.js): snapshots & restores `prayers`, checks `serverTime`, `timeZone`, `isFriday`, `nextPrayer`, `lastUpdatedAt`, `lastUpdatedBy`, single `PATCH /prayer-times/:name`, and bulk `PUT /prayer-times`. Must keep passing untouched in `MANUAL` mode.
- [server/scripts/auth.smoke.test.js](file:///d:/MASJID%20AL-NOOR/server/scripts/auth.smoke.test.js) & [profile.smoke.test.js](file:///d:/MASJID%20AL-NOOR/server/scripts/profile.smoke.test.js): hit `GET /prayer-times` (`200`).
- [server/scripts/audit.smoke.test.js](file:///d:/MASJID%20AL-NOOR/server/scripts/audit.smoke.test.js): calls `PATCH /prayer-times/ISHA` and checks `prayers.updated` audit log (restores after).
- [server/scripts/rbac2.smoke.test.js](file:///d:/MASJID%20AL-NOOR/server/scripts/rbac2.smoke.test.js): tests `IMAM` & `IMAM+AUDITOR` `PATCH /prayer-times/FAJR` validation failure (`400`) vs `AUDITOR` (`403`).
- [server/scripts/security.test.js](file:///d:/MASJID%20AL-NOOR/server/scripts/security.test.js): checks public headers on `GET /prayer-times`.
- [server/scripts/rbac.matrix.test.js](file:///d:/MASJID%20AL-NOOR/server/scripts/rbac.matrix.test.js): checks `GET /`, `PUT /`, `PATCH /:name`.
- [server/tests/prayerSchedule.test.js](file:///d:/MASJID%20AL-NOOR/server/tests/prayerSchedule.test.js): tests `getNextPrayer(SAMPLE_PRAYERS, now, TZ)` and `getTodayInfo`.

### Client Tests
- [client/src/pages/public/__tests__/Home.test.jsx](file:///d:/MASJID%20AL-NOOR/client/src/pages/public/__tests__/Home.test.jsx): mocks `getPrayerTimes` returning `{ prayers, nextPrayer, isFriday, serverTime, timeZone }`.
- [client/src/components/public/__tests__/PrayerScheduleTable.test.jsx](file:///d:/MASJID%20AL-NOOR/client/src/components/public/__tests__/PrayerScheduleTable.test.jsx): renders `PrayerScheduleTable` with `prayers`, `nextPrayer`, `isFriday`.
- [client/src/pages/dashboard/__tests__/DashboardPrayerTimes.test.jsx](file:///d:/MASJID%20AL-NOOR/client/src/pages/dashboard/__tests__/DashboardPrayerTimes.test.jsx): tests editing and saving 6 rows in `MANUAL` mode.
- [client/src/routes/__tests__/RoleRoute.test.jsx](file:///d:/MASJID%20AL-NOOR/client/src/routes/__tests__/RoleRoute.test.jsx): tests `/dashboard/prayer-times` guard (`PRAYERS_UPDATE`).
