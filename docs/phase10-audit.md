# Phase 10 Codebase Audit — MASJID AL-NOOR (مسجد النور)

Generated prior to Phase 10 refactoring (`RBAC v2`, `AuditLog`, `Soft Delete`, `File Storage Abstraction`, `Migration`).

---

## 1. Roles, Single-Role Assumptions & Guards (`server/` + `client/`)

### 1.1 Role Constants & Model (`server/`)
- [server/src/config/constants.js](server/src/config/constants.js):
  - `ROLES = { ADMIN: 'ADMIN', IMAM: 'IMAM', MEMBER: 'MEMBER' }`, `ROLE_VALUES` (single enum model).
  - `USER_SORT_FIELDS` includes `'role'`.
- [server/src/models/User.js](server/src/models/User.js):
  - Stores single `role` String (`enum: ROLE_VALUES`, `default: ROLES.MEMBER`), indexed `{ role: 1 }`.
  - No `roles: [String]` array yet.
- [server/src/seed/seed.js](server/src/seed/seed.js):
  - Admin seed sets `role: ROLES.ADMIN` only.

### 1.2 Permissions & Middleware (`server/`)
- [server/src/config/permissions.js](server/src/config/permissions.js):
  - Uses SCREAMING_SNAKE_CASE values (`DASHBOARD_VIEW`, `PROFILE_EDIT_OWN`, `PRAYER_VIEW`, `PRAYER_UPDATE`, `ANNOUNCEMENT_CREATE`, `ANNOUNCEMENT_EDIT_OWN`, `ANNOUNCEMENT_EDIT_ANY`, `ANNOUNCEMENT_DELETE_ANY`, `USERS_VIEW`, `USERS_MANAGE`, `ROLES_ASSIGN`, `SETTINGS_MANAGE`).
  - Uses static `ROLE_PERMISSIONS` map and single-role helpers `getPermissionsForRole(role)`, `hasPermission(role, permission)`, `hasAnyRole(role, roles)`.
- [server/src/middleware/auth.js](server/src/middleware/auth.js):
  - `protect` sets `req.user` directly from `User.findById` without attaching resolved `permissions` or DB roles.
  - `authorize(...roles)` calls `hasAnyRole(req.user.role, roles)`.
  - `requirePermission(...permissions)` calls `hasPermission(req.user.role, perm)`.
  - No `requireAnyPermission` or policy-based `requireAccess` middleware yet.
  - 403 denials do not currently persist `access.denied` audit entries.

### 1.3 Service & Route Call Sites Reading `role` or `PERMISSIONS` (`server/`)
- [server/src/controllers/auth.controller.js](server/src/controllers/auth.controller.js): `me` returns `permissions: getPermissionsForRole(user.role)`.
- [server/src/services/auth.service.js](server/src/services/auth.service.js): `registerUser` sets `role: ROLES.MEMBER`; returns `getPermissionsForRole(safeUser.role)` in register & login.
- [server/src/services/profile.service.js](server/src/services/profile.service.js): `getProfile` returns `getPermissionsForRole(safeUser.role)`.
- [server/src/services/users.service.js](server/src/services/users.service.js):
  - `listUsers` filters `filter.role = role`.
  - `getUserStats` counts `{ role: ROLES.ADMIN / IMAM / MEMBER }`.
  - `createUser` reads `role`, forces `mustChangePassword: true`.
  - `updateUserRole` updates single `targetUser.role` and checks last-admin count `{ role: ROLES.ADMIN, isActive: true }`.
  - `updateUserStatus` checks last-admin count `{ role: ROLES.ADMIN, isActive: true }`.
- [server/src/services/announcements.service.js](server/src/services/announcements.service.js):
  - `updateAnnouncement` directly checks `hasPermission(actor?.role, PERMISSIONS.ANNOUNCEMENT_EDIT_ANY)` and `String(announcement.author) !== String(actorId)` (private ownership check).
- [server/src/routes/announcements.routes.js](server/src/routes/announcements.routes.js):
  - `POST /`: `requirePermission(PERMISSIONS.ANNOUNCEMENT_CREATE)`
  - `PATCH /:id`: `requirePermission(PERMISSIONS.ANNOUNCEMENT_EDIT_OWN)`
  - `DELETE /:id`: `requirePermission(PERMISSIONS.ANNOUNCEMENT_DELETE_ANY)`
- [server/src/routes/prayerTimes.routes.js](server/src/routes/prayerTimes.routes.js):
  - `PUT /` & `PATCH /:name`: `requirePermission(PERMISSIONS.PRAYER_UPDATE)`
- [server/src/routes/profile.routes.js](server/src/routes/profile.routes.js):
  - `GET /`: `requirePermission(PERMISSIONS.DASHBOARD_VIEW)`
  - `PATCH /` & `PATCH /password`: `requirePermission(PERMISSIONS.PROFILE_EDIT_OWN)`
- [server/src/routes/settings.routes.js](server/src/routes/settings.routes.js):
  - `GET /admin-meta`, `PATCH /`, `POST /images/:kind`, `DELETE /images/:kind`: `requirePermission(PERMISSIONS.SETTINGS_MANAGE)`
- [server/src/routes/users.routes.js](server/src/routes/users.routes.js):
  - `GET /`, `GET /stats`, `GET /:id`: `requirePermission(PERMISSIONS.USERS_VIEW)`
  - `POST /`: `requirePermission(PERMISSIONS.USERS_MANAGE, PERMISSIONS.ROLES_ASSIGN)`
  - `PATCH /:id`, `PATCH /:id/status`, `POST /:id/reset-password`: `requirePermission(PERMISSIONS.USERS_MANAGE)`
  - `PATCH /:id/role`: `requirePermission(PERMISSIONS.ROLES_ASSIGN)`
- [server/src/routes/dev.routes.js](server/src/routes/dev.routes.js):
  - Uses `req.user.role`, `authorize(ROLES.IMAM, ROLES.ADMIN)`, `authorize(ROLES.ADMIN)`, and `hasPermission(req.user.role, permission)`.
- [server/src/validators/user.validator.js](server/src/validators/user.validator.js):
  - Validates single `role: z.enum(ROLE_VALUES)`.

### 1.4 Client Single-Role & Permission References (`client/`)
- [client/src/config/permissions.js](client/src/config/permissions.js): old SCREAMING_SNAKE_CASE permission values & 3 `ROLES`.
- [client/src/context/AuthContext.jsx](client/src/context/AuthContext.jsx): `hasRole` only checks `user?.role` (`roles.includes(user.role)`).
- [client/src/components/auth/Can.jsx](client/src/components/auth/Can.jsx) & [client/src/routes/RoleRoute.jsx](client/src/routes/RoleRoute.jsx): support `allowedRoles`/`roles` + `allowedPermissions`/`permissions` (all-semantics only; needs `anyPermissions`/`permissionMode` option too).
- [client/src/utils/roleRedirect.js](client/src/utils/roleRedirect.js): switches on single `role` string.
- [client/src/components/ui/RoleBadge.jsx](client/src/components/ui/RoleBadge.jsx): renders 1 badge for 3 roles.
- [client/src/config/navigation.js](client/src/config/navigation.js): uses old permission constants and `user?.role`.
- [client/src/layouts/DashboardLayout.jsx](client/src/layouts/DashboardLayout.jsx), [client/src/layouts/PublicLayout.jsx](client/src/layouts/PublicLayout.jsx), [client/src/pages/Forbidden.jsx](client/src/pages/Forbidden.jsx), [client/src/pages/auth/Login.jsx](client/src/pages/auth/Login.jsx), [client/src/pages/auth/Register.jsx](client/src/pages/auth/Register.jsx), [client/src/pages/dashboard/Profile.jsx](client/src/pages/dashboard/Profile.jsx), [client/src/routes/DashboardIndexRedirect.jsx](client/src/routes/DashboardIndexRedirect.jsx), [client/src/routes/GuestRoute.jsx](client/src/routes/GuestRoute.jsx): pass `user?.role` into `getDashboardPath` and render single `<RoleBadge />`.
- [client/src/pages/dashboard/admin/AdminUsers.jsx](client/src/pages/dashboard/admin/AdminUsers.jsx), [client/src/pages/dashboard/admin/AdminUserDetail.jsx](client/src/pages/dashboard/admin/AdminUserDetail.jsx), [client/src/components/dashboard/UserFormModal.jsx](client/src/components/dashboard/UserFormModal.jsx): single-role dropdowns and filter.
- [client/src/components/dashboard/DashboardPlaceholder.jsx](client/src/components/dashboard/DashboardPlaceholder.jsx), [DashboardAnnouncementForm.jsx](client/src/pages/dashboard/DashboardAnnouncementForm.jsx), [DashboardAnnouncements.jsx](client/src/pages/dashboard/DashboardAnnouncements.jsx), [dashboardRoutes.jsx](client/src/routes/dashboardRoutes.jsx): reference old permission keys.
- [client/src/pages/dev/RbacCheck.jsx](client/src/pages/dev/RbacCheck.jsx), [RouteSheet.jsx](client/src/pages/dev/RouteSheet.jsx), [AuthCheck.jsx](client/src/pages/dev/AuthCheck.jsx), [UiGallery.jsx](client/src/pages/dev/UiGallery.jsx): `RbacCheck` embeds a hardcoded role-permission matrix.

---

## 2. `[AUDIT]` Console Lines to Replace (`12` total)

Every occurrence below must be replaced by structured `recordAudit(...)` calls (`0` `[AUDIT]` console lines remaining):
1. `server/src/services/announcements.service.js:126` — `created announcement`
2. `server/src/services/announcements.service.js:187` — `updated announcement`
3. `server/src/services/announcements.service.js:207` — `deleted announcement`
4. `server/src/services/prayerTimes.service.js:78` — `updated prayer times` (single)
5. `server/src/services/prayerTimes.service.js:127` — `updated prayer times` (bulk)
6. `server/src/services/profile.service.js:58` — `updated own profile`
7. `server/src/services/profile.service.js:90` — `changed own password`
8. `server/src/services/settings.service.js:81` — `updated masjid settings`
9. `server/src/services/settings.service.js:124` — `uploaded masjid <kind> image`
10. `server/src/services/settings.service.js:152` — `removed masjid <kind> image`
11. `server/src/services/users.service.js:120` — `created user`
12. `server/src/services/users.service.js:164` — `updated details of user`
13. `server/src/services/users.service.js:190` — `reset password of user`
14. `server/src/services/users.service.js:238` — `changed role`
15. `server/src/services/users.service.js:278` — `changed status`

*(Plus auth actions: `auth.register`, `auth.login`, `auth.login_failed`, `auth.logout`, and `access.denied` in middleware.)*

---

## 3. Hard Deletes Found (`server/`)

- `server/src/services/announcements.service.js:204` (`await announcement.deleteOne()`) -> Convert to soft delete (`announcement.softDelete(actorId)`), add `/trash` and `/:id/restore`.
- `server/src/seed/seed.js:121-123` (`PrayerTime.deleteMany({})`, `Announcement.deleteMany({})`, `MasjidSettings.deleteMany({})`) -> `--reset` seed helper only.
- Note: [client/src/components/public/MosqueSchemaJsonLd.jsx](client/src/components/public/MosqueSchemaJsonLd.jsx), `useDocumentTitle.js`, `useSeo.js` call DOM element `.remove()` (unrelated to Mongoose).

---

## 4. Direct Cloudinary / Upload Coupling (`server/`)

- [server/src/utils/imageUpload.js](server/src/utils/imageUpload.js): directly configures `v2 as cloudinary`, exposes `uploadBufferToCloudinary`, `deleteCloudinaryImageBestEffort`, `verifyImageMagicBytes`.
- [server/src/services/settings.service.js](server/src/services/settings.service.js): imports `uploadBufferToCloudinary` / `deleteCloudinaryImageBestEffort` directly and checks `env.cloudinary.isConfigured`.
- [server/src/config/env.js](server/src/config/env.js): reads `CLOUDINARY_*` without a `STORAGE_PROVIDER` abstraction.

---

## 5. Tests Asserting Old Permission Names or Single-Role Shapes

### Backend Tests
- [server/scripts/auth.smoke.test.js](server/scripts/auth.smoke.test.js)
- [server/scripts/rbac.smoke.test.js](server/scripts/rbac.smoke.test.js) (imports `getPermissionsForRole`, checks `role` and old permissions)
- [server/scripts/prayer.smoke.test.js](server/scripts/prayer.smoke.test.js)
- [server/scripts/announcements.smoke.test.js](server/scripts/announcements.smoke.test.js) (uses `PATCH /:id/role` setup, deletes announcements and cleans up)
- [server/scripts/settings.smoke.test.js](server/scripts/settings.smoke.test.js)
- [server/scripts/profile.smoke.test.js](server/scripts/profile.smoke.test.js)
- [server/scripts/security.test.js](server/scripts/security.test.js)
- [server/scripts/rbac.matrix.test.js](server/scripts/rbac.matrix.test.js) (hardcoded 30-route matrix across 4 columns; must add `AUDITOR`, `IMAM+AUDITOR`, and new routes)

### Frontend Tests
- [client/src/test/test-utils.jsx](client/src/test/test-utils.jsx) (`DEFAULT_ROLE_PERMISSIONS` + `hasRole`)
- `Can.test.jsx`, `ProtectedRoute.test.jsx`, `RoleRoute.test.jsx`, `GuestRoute.test.jsx`
- `DashboardLayoutSeo.test.jsx`, `navigation.test.jsx`, `roleRedirect.test.js`
- `Login.test.jsx`, `Register.test.jsx`, `Profile.test.jsx`
- `AdminUsers.test.jsx`, `DashboardAnnouncements.test.jsx`, `DashboardAnnouncementForm.test.jsx`, `DashboardPrayerTimes.test.jsx`, `DashboardSettings.test.jsx`
