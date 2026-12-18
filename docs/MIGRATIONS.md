# Database Migrations — MASJID AL-NOOR

This repository includes a lightweight forward migration runner (`server/src/migrations/runner.js`) tracking applied migrations in the `migrations` MongoDB collection.

---

## Commands (`cd server`)

- **Check status:** `npm run migrate:status`
- **Preview changes without writing:** `npm run migrate:up -- --dry-run`
- **Apply pending migrations (development):** `npm run migrate:up`
- **Apply pending migrations (production):**
  ```bash
  CONFIRM_MIGRATE=yes npm run migrate:up
  ```

> **Always run `mongodump` before migrating any real database.** See [scripts/backup.md](../scripts/backup.md).

---

## Registered Migrations

### `001-rbac-v2`
- Upserts all 9 system roles (`ADMIN`, `IMAM`, `COMMITTEE`, `TREASURER`, `AUDITOR`, `TEACHER`, `VOLUNTEER`, `PARENT`, `MEMBER`) into `roles`.
- Scans `users` in `bulkWrite` batches of 500:
  - Skips any user that already has a non-empty `roles` array.
  - Otherwise sets `roles = unique(["MEMBER", legacyRole])` sorted by priority and recomputes the legacy `role` mirror.
  - Never modifies password hashes or any unrelated fields.
- Idempotent: re-running reports `0 updated`.

### `002-prayer-v2`
- Resyncs system roles in `roles` with the 4 Phase 11 permissions (`prayers.configure`, `prayers.verify`, `calendar.confirm_dates`, `special_timings.manage` assigned to `ADMIN` and `IMAM`).
- Creates the singleton `PrayerSettings` document (`MANUAL` mode by default, Dondaicha placeholder coordinates `21.32 N, 74.57 E`, `Asia/Kolkata`, `Karachi`, `Hanafi`) if absent.
- Idempotent: re-running preserves existing admin/imam prayer configuration.

---

## Safe Production Deploy Order

1. **Back up Atlas:** run `mongodump` (see [scripts/backup.md](../scripts/backup.md)).
2. **Deploy new backend code** to Render *(in production, startup checks verify all 9 roles and singleton `PrayerSettings` exist — if missing, Render exits fast cleanly until `migrate:up` runs).*
3. **Sync indexes & run migration** (from Render Shell or secure one-off terminal with production `MONGODB_URI`):
   ```bash
   cd server
   npm run db:indexes
   CONFIRM_MIGRATE=yes npm run migrate:up
   npm run migrate:status
   ```
4. **Verify:** check `GET /api/health/ready`, `GET /api/roles` (as Admin), `GET /api/prayer-times/schedule`, and test user login.

---

## Rollback Note

`001-rbac-v2` is **non-destructive**:
- The legacy `User.role` field is preserved as a computed mirror on every user document (removal is deferred until Phase 24).
- If you must roll back application code to Phase 9, existing user documents continue working seamlessly because `User.role` remains populated and accurate.
- The `roles` array, `roles` collection, and `auditlogs` collection are harmless to older builds.
