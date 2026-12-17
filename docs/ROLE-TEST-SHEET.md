# Manual Role & Security Test Sheet — MASJID AL-NOOR

Use this sheet to manually sign off all permissions, ownership rules, security headers, and deployment behavior.

---

## 1. Guest (Unauthenticated)

| Area / URL | Action / API Call | Expected | Result |
| :--- | :--- | :--- | :--- |
| `/` | Load Home on desktop & phone (`375px`) | Full `100svh` hero, Next Jamaat live countdown, Announcements, Visit Us, zero console errors | |
| `/prayer-times` | View timetable | Sorted daily prayers + Friday/Jumuah indicator shown cleanly | |
| `/announcements` | Search & filter categories | Matching items shown, URL syncs query params | |
| `/about`, `/contact` | View Masjid details & map | Embed map or safe "Open in Google Maps" link (`noopener noreferrer`) | |
| `/dashboard/admin` | Open directly in browser | Redirects to `/login` preserving safe `from` path | |
| DevTools `fetch('/api/users')` | Call protected API directly | HTTP `401` `{ success: false, message }` | |

---

## 2. Member (`ROLE: MEMBER`)

| Area / URL | Action / API Call | Expected | Result |
| :--- | :--- | :--- | :--- |
| `/login` | Sign in as Member | Lands on `/dashboard/member`; sidebar shows **Overview** and **Profile** only | |
| `/dashboard/prayer-times` | Open directly in URL bar | Renders `403 Forbidden` in place (URL does **not** redirect) | |
| `/dashboard/announcements` | Open directly in URL bar | Renders `403 Forbidden` in place | |
| `/dashboard/settings` | Open directly in URL bar | Renders `403 Forbidden` in place | |
| `/dashboard/admin/users` | Open directly in URL bar | Renders `403 Forbidden` in place | |
| `/dashboard/profile` | Edit Name & Phone; Email disabled | Name/Phone update (`200`), top bar updates immediately, Email locked | |
| DevTools `fetch('/api/prayer-times/FAJR', { method: 'PATCH', ... })` | Attempt protected write | HTTP `403` without exposing allowed roles | |

---

## 3. Imam (`ROLE: IMAM`)

| Area / URL | Action / API Call | Expected | Result |
| :--- | :--- | :--- | :--- |
| `/login` | Sign in as Imam | Lands on `/dashboard/imam`; sidebar shows Overview, Prayer Times, Announcements, Profile | |
| `/dashboard/prayer-times` | Update a prayer & save | `200 OK`, public `/prayer-times` reflects update immediately | |
| `/dashboard/announcements` | Create announcement & edit **own** post | Create & Edit succeed (`201`/`200`); Delete button absent | |
| `/dashboard/announcements/:otherId/edit` | Try editing **Admin's** announcement | Blocked with `403` (ownership enforcement) | |
| DevTools `DELETE /api/announcements/:ownId` | Try deleting own announcement | HTTP `403` (Admin only) | |
| `/dashboard/settings`, `/dashboard/admin/users` | Open Admin routes directly | Renders `403 Forbidden` in place | |

---

## 4. Admin (`ROLE: ADMIN`)

| Area / URL | Action / API Call | Expected | Result |
| :--- | :--- | :--- | :--- |
| `/login` | Sign in as Admin | Lands on `/dashboard/admin`; all sidebar links visible | |
| `/dashboard/announcements` | Edit any post + Delete via `ConfirmModal` | Succeeds (`200 OK`) for any author | |
| `/dashboard/settings` | Edit tagline/about/map + invalid URL test | Validation catches bad URL; valid save updates `/`, `/about`, `/contact` | |
| `/dashboard/admin/users` | Search, role filter, sort columns, pagination | URL query string syncs cleanly; own row actions disabled | |
| `/dashboard/admin/users` → **Add User** | Create new user (no password input) | One-time 12-char temporary password modal appears; Copy + tick required to close | |
| Incognito login as created user | Sign in with temporary password | Forced to `/dashboard/profile?force=1` (`PASSWORD_CHANGE_REQUIRED`); unlocks dashboard after password set | |
| **Window A** + **Window B** (same user) | Change password in Window A; navigate in Window B | Window A stays signed in; Window B logs out (`401`) on next protected request | |
| `/dashboard/admin/users/:id` → **Reset Password** | Reset another user's password + confirm | New temporary password issued once; target user's active session dies immediately | |
| `/dashboard/admin/users` → **Deactivate** | Deactivate active test user | Deactivated user gets `401` on next request | |
| Cross-tab logout | Log out in Tab 1 while Tab 2 is open | Tab 2 clears state and navigates to `/login` automatically | |

---

## 5. Deployed Environment Extra Checks (Vercel + Render)

| Check | Action | Expected | Result |
| :--- | :--- | :--- | :--- |
| Auth Cookie Flags | DevTools → Application → Cookies after `/login` | `masjid_token` has `HttpOnly`, `Secure`, `SameSite=Lax` (`COOKIE_MODE=proxy`) | |
| CSP Console Audit | Visit `/`, `/prayer-times`, `/contact` (Map), `/dashboard/settings` (Images) | Zero CSP violation errors in Browser Console | |
| Cold-Start Banner | Wait >15m idle (free tier) or throttle network in DevTools (>4s) on initial load | `"Server is waking up, please wait..."` displays at 4s and disappears on response | |
| Real Mobile Device | Open live site on phone (`375px` portrait & landscape) | Hero fills `100svh`, drawer closes on Escape, zero horizontal scroll | |
