# Phase 4 Frontend Audit (`client/`)

Audit performed prior to Phase 4 refactoring.

## 1. Current Routes (`src/routes/AppRouter.jsx`)
- Uses `<BrowserRouter>` + `<Routes>` instead of a data router (`createBrowserRouter` + `RouterProvider`).
- All page components are statically imported and bundled together (including `/dev/*` pages).
- Public (`PublicLayout`): `/`, `/prayer-times`, `/announcements`, `/about`, `/contact`.
- Dev (`PublicLayout`, gated by `import.meta.env.DEV`): `/dev/status`, `/dev/auth`, `/dev/rbac`.
- Auth (`GuestRoute` + `AuthLayout`): `/login`, `/register`.
- Dashboard (`ProtectedRoute` + `DashboardLayout` + `RoleRoute`): `/dashboard/admin`, `/dashboard/admin/users`, `/dashboard/settings`, `/dashboard/imam`, `/dashboard/prayer-times`, `/dashboard/announcements`, `/dashboard/member`. Missing `/dashboard` index redirect.
- Fallback `*`: `NotFound` is rendered outside `PublicLayout`.
- Missing: route-level `errorElement`, global `ErrorBoundary`, scroll-to-top on navigation, and dynamic `document.title` management.

## 2. Layouts (`src/layouts/`)
- **`PublicLayout.jsx`**: Non-sticky header; missing `"Skip to main content"` link and `id="main"` on `<main>`; mobile drawer lacks `Escape` key handler and focus return; footer does not display address/phone from masjid settings.
- **`AuthLayout.jsx`**: Lacks footer note; uses raw palette classes instead of `@theme` tokens.
- **`DashboardLayout.jsx`**: Hardcodes navigation items and `<Can>` blocks directly inside JSX instead of using a config-driven `config/navigation.js`; lacks icons (`lucide-react`), breadcrumbs, and mobile drawer `Escape`/focus handling.

## 3. Auth & Route Guards
- **`AuthContext.jsx`**: Memoizes value, stores no auth data in `localStorage`/`sessionStorage`, but lacks `refreshUser` and cross-tab sync (`BroadcastChannel("masjid-auth")`).
- **`axios.js`**: `401` interceptor triggers redirect without passing `{ reason: "expired" }` router state for the expired-session banner.
- **Open-redirect risk**: `Login.jsx` and `Register.jsx` build `redirectTarget` directly from `location.state.from` without a `safeRedirect()` validator.
- **`RoleRoute.jsx` & `Can.jsx`**: `RoleRoute` only accepts `allowedRoles` (not `permissions`); `<Can>` only accepts `permission` (not `roles`).
- **`roleRedirect.js`**: Uses raw `'ADMIN'`/`'IMAM'`/`'MEMBER'` strings instead of `ROLES` constants.

## 4. Duplicated UI Code & Inconsistent Styling
- No centralized `@theme` tokens in `src/index.css`; `Inter` font and `prefers-reduced-motion` rules are missing.
- Repeated raw `<button>`, `<input>`, `<select>`, `<table>`, and pagination markup across `Login.jsx`, `Register.jsx`, `AdminUsers.jsx`, `Announcements.jsx`, `PrayerTimes.jsx`, `SystemCheck.jsx`, `AuthCheck.jsx`, and `RbacCheck.jsx`.
- Duplicated `isEmbeddableMapUrl` + map fallback markup in `About.jsx` and `Contact.jsx`.
- Duplicated `CATEGORY_STYLES` in `Home.jsx` and `Announcements.jsx`.
- Duplicated role badge styles across `AdminUsers.jsx`, `DashboardPlaceholder.jsx`, and `DashboardLayout.jsx` (no shared `RoleBadge` component).
- `Login.jsx` and `Register.jsx` use manual form state instead of `react-hook-form` + Zod; `Register.jsx` lacks a live password rules checklist.

## 5. Raw Role / Permission Strings
- `src/utils/roleRedirect.js`: raw `'ADMIN'`, `'IMAM'`, `'MEMBER'` case labels.
- `src/pages/dashboard/admin/AdminUsers.jsx`: raw `ROLE_BADGE_CLASSES` keys (`ADMIN`, `IMAM`, `MEMBER`).
- `src/pages/public/Home.jsx` & `Announcements.jsx`: raw category strings (`NOTICE`, `UPDATE`, `PROGRAM`).

## 6. Loading, Error, Empty States & Accessibility Gaps
- Missing `Skeleton` placeholder component and `PageHeader` / `Pagination` / `ResponsiveTable` primitives.
- Several buttons/links use small padding (`px-2 py-0.5`, `px-3 py-1.5`) below the 44px touch target guideline.
- Mobile navigation drawers in `PublicLayout` and `DashboardLayout` do not close on `Escape` or manage focus back to the toggle button.
- No `"Skip to main content"` link for keyboard users.
- `Login.jsx` lacks autofocus on the email field.

## 7. Browser Storage Audit
- Inspected all files in `client/src/`: **zero** reads or writes to `localStorage`, `sessionStorage`, or `document.cookie`. Authentication remains strictly `httpOnly` cookie-based.

## 8. Test Coverage
- Zero automated frontend unit or component tests (`vitest` / `@testing-library/react` not yet installed).
