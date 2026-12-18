# Deployment Guide — MASJID AL-NOOR (مسجد النور)

Complete beginner-friendly checklist for deploying **Render (API)** + **Vercel (Frontend)** + **MongoDB Atlas (Database)**.

---

## Checklist Overview

- [ ] **(a)** MongoDB Atlas production database + least-privilege user created
- [ ] **(b)** Cloudinary production credentials ready *(optional)*
- [ ] **(c)** Render backend service created, env vars set, initial admin seeded
- [ ] **(d)** Vercel frontend deployed with `VITE_API_URL=/api` and `client/vercel.json` updated
- [ ] **(e)** Render `CLIENT_URL` updated to final Vercel origin & redeployed
- [ ] **(f)** `TRUST_PROXY`, cookies, and rate limits verified
- [ ] **(g)** Custom domain configuration *(optional)*
- [ ] **(h)** Render cold-start keepalive / wake-up behavior verified
- [ ] **(i)** Post-deploy checklist & rollback readiness verified

---

## (a) MongoDB Atlas Production Setup

1. Create a **separate production cluster/database** (for example database name `masjid_al_noor_prod`, separate from local development).
2. **Create a dedicated DB user** under **Database Access**:
   - Do **not** grant `Atlas admin` or `Read and write to any database`.
   - Grant **Built-in Role → `readWrite`** scoped specifically to `masjid_al_noor_prod`.
   - Use **Autogenerate Secure Password** (avoid `@`, `:`, `/` characters unless URL-encoded).
   - *Audit Log DB-level Immutability Note:* Application Mongoose hooks block updates/deletes on `AuditLog`; for full defense-in-depth immutability against accidental direct DB edits, configure production `auditlogs` access using a MongoDB role restricted to `insert` and `find` (no `update` or `remove` on `auditlogs`).
3. **Network Access:**
   - Render free tier has outbound dynamic IPs, so add **`0.0.0.0/0`** with a strong DB password and TLS (Atlas enforces TLS automatically).
   - *Trade-off & Alternative:* Allowing `0.0.0.0/0` relies on strong credentials + TLS rather than IP allowlisting. For strict IP-restricted access, upgrade Render to a paid tier with static outbound IPs and add only those IPs in Atlas.
4. **Alerts & Backups:**
   - Enable Atlas Alerts for high connection count / disk usage.
   - Atlas **M0 (Free)** has **no automated backups** — follow [scripts/backup.md](scripts/backup.md) weekly with `mongodump`.

---

## (b) Cloudinary Production Setup *(Optional)*

- If enabling hero/masjid photo uploads from Admin Dashboard:
  1. Create a Cloudinary production account or dedicated folder (`masjid-al-noor` is set server-side; **upload preset is NOT needed** because uploads are authenticated with your API key/secret).
  2. Keep `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` ready for Render.
  3. Without these 3 variables, the app runs normally using bundled SVG fallback imagery (`503` if upload is attempted).

---

## (c) Render Backend Deployment

1. Generate a strong 64-byte `JWT_SECRET` locally (do **not** reuse dev placeholders):
   ```bash
   cd server
   npm run gen:secret
   ```
2. On [render.com](https://render.com), click **New + → Blueprint** (uses [render.yaml](render.yaml)) or **New + → Web Service** (`Root Directory: server`, `Build Command: npm ci`, `Start Command: npm start`, `Health Check Path: /api/health/ready`, Region: `Singapore`).
3. Add the required **Environment Variables** in Render (see `server/.env.production.example`):
   - `NODE_ENV` = `production`
   - `COOKIE_MODE` = `proxy` *(recommended — keeps auth cookies first-party `SameSite=Lax` via Vercel `/api` rewrites)*
   - `TRUST_PROXY` = `2` *(Vercel edge rewrite + Render proxy = 2 hops; use `1` if calling Render directly without Vercel rewrites)*
   - `TZ` = `Asia/Kolkata`
   - `JWT_SECRET` = *(output from `npm run gen:secret`, minimum 32 chars)*
   - `JWT_EXPIRES_IN` = `7d`
   - `AUTH_RATE_LIMIT_MAX` = `10` *(server refuses startup in prod if > 20)*
   - `UPLOAD_RATE_LIMIT_MAX` = `10`
   - `API_RATE_LIMIT_MAX` = `100`
   - `PUBLIC_RATE_LIMIT_MAX` = `300`
   - `WRITE_RATE_LIMIT_MAX` = `60`
   - `ALADHAN_BASE_URL` = `https://api.aladhan.com/v1` *(optional override for monthly astronomical calculation API)*
   - `PRAYER_CALC_TIMEOUT_MS` = `5000` *(HTTP timeout ms before falling back transparently to local `adhan` math)*
   - `MONGODB_URI` = *(your production Atlas URI)*
   - `CLIENT_URL` = `https://YOUR-VERCEL-APP.vercel.app` *(temporary HTTPS placeholder until Step d)*
   - *(Optional Cloudinary vars)*: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
4. Deploy and wait for green **Live** status (`/api/health/ready` returns `200`).
5. **Take `mongodump` backup (for existing DBs), sync indexes, run migrations & seed:**
   - First back up any existing production database via `mongodump` (see [scripts/backup.md](scripts/backup.md)).
   - Open **Render Shell** (paid) or temporarily run from a secure terminal targeting `MONGODB_URI`:
     ```bash
     npm run db:indexes
     CONFIRM_MIGRATE=yes npm run migrate:up
     npm run migrate:status
     npm run seed
     ```
   - *(Note: In production, startup checks refuse to boot if RBAC `roles` haven't been synced by `migrate:up`. Set `SEED_ADMIN_PASSWORD` `>= 12` chars and remove temporary `SEED_ADMIN_*` / `CONFIRM_MIGRATE` env vars once done.)*

---

## (d) Vercel Frontend Deployment (`COOKIE_MODE=proxy`)

1. Open [client/vercel.json](client/vercel.json) and replace **`https://YOUR-RENDER-SERVICE.onrender.com`** on the `/api/:path*` rewrite line with your real Render URL (example: `https://masjid-al-noor.onrender.com/api/:path*`), commit, and push to GitHub.
   > Also update `client/public/robots.txt` and `client/public/sitemap.xml` when you know your final domain.
2. On [vercel.com](https://vercel.com), **Add New → Project** → import repo → select **`client`**:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Environment Variables:** `VITE_API_URL` = `/api`
3. Click **Deploy** and note your Vercel URL (e.g. `https://masjid-al-noor-dun.vercel.app`).

---

## (e) Finalize Render `CLIENT_URL`

1. Go back to **Render → Environment** and update `CLIENT_URL` to your exact Vercel URL (comma-separated if adding a custom domain, **no trailing slash**):
   ```text
   https://masjid-al-noor-dun.vercel.app
   ```
2. Click **Save Changes** so Render restarts with the updated CORS allowlist.

---

## (f) Verify `TRUST_PROXY`, Cookies & Rate Limiting

1. **Verify `req.ip` locally before deploying:** With `NODE_ENV=development` and `TRUST_PROXY=2`, send a simulated `X-Forwarded-For: 203.0.113.10, 198.51.100.2, 10.0.0.1` header while logged in:
   ```bash
   curl -i -b cookies.txt -H "X-Forwarded-For: 203.0.113.10, 198.51.100.2, 10.0.0.1" http://localhost:5000/api/dev/debug-ip
   ```
   Confirm `data.ip` resolves cleanly to the left-of-2-hops client IP (this dev route is automatically **404** in production).
2. **Verify in real browser + curl against Vercel (`/api`):**
   ```bash
   API_BASE_URL="https://YOUR-VERCEL-APP.vercel.app/api" \
   CLIENT_URL="https://YOUR-VERCEL-APP.vercel.app" \
   PROD_ADMIN_EMAIL="admin@yourdomain.com" \
   PROD_ADMIN_PASSWORD="your-strong-password" \
   npm --prefix server run test:prod
   ```
3. In Chrome DevTools → **Network** → trigger 6+ `/api/prayer-times` requests or invalid `/api/auth/login` calls and verify `RateLimit-Remaining` decrements normally (proving per-user IP is tracked, not Vercel/Render's edge IP).

---

## (g) Custom Domain Notes *(Optional)*

When connecting a custom domain (e.g. `https://masjidalnoor.org`) on Vercel:
1. Update **Render → `CLIENT_URL`**: `https://masjidalnoor.org,https://www.masjidalnoor.org`.
2. Update `client/public/robots.txt` and `client/public/sitemap.xml` with your custom domain.
3. No CSP change is required if API requests remain routed through `/api` (`connect-src 'self'`) and Google Maps embeds use `https://www.google.com/maps/embed?...`.

---

## (h) Render Free-Tier Cold Starts

Render free-tier instances sleep after 15 minutes of inactivity and take **30–60 seconds** on the first request.
- **Built-in Frontend UX:** When the initial page request stays pending past **4 seconds**, the app displays `"Server is waking up, please wait a few seconds…"` automatically and dismisses it on response.
- **Keepalive Option:** Configure a free monitor (e.g. UptimeRobot) to `GET https://YOUR-RENDER-SERVICE.onrender.com/api/health` every 5 minutes, or upgrade Render to a paid Starter instance.

---

## (i) Post-Deploy Checklist, First 10 Minutes & Rollback

### First 10 Minutes After Go-Live
1. Run `npm --prefix server run test:prod` against both Render direct URL and `https://YOUR-VERCEL-APP.vercel.app/api`.
2. Open your live site in Chrome & mobile: inspect Console (**0 CSP errors**, **0 mixed-content/CORS errors**).
3. Sign in as Seed Admin → go to **Dashboard → Profile** → change password immediately if it was a setup password.
4. Go to **Dashboard → Masjid Settings** → replace `[Placeholder]` copy with real masjid address, timings contact details, and Google Maps embed URL.
5. Check **Dashboard → Prayer Times** and verify today's Azaan/Jamaat times and Next Prayer countdown.

### Rollback Procedure
- **Backend (Render):** Open **Render Dashboard → Events / Deploys** → click **Rollback to this deploy** on the last healthy commit.
- **Frontend (Vercel):** Open **Vercel Dashboard → Deployments** → click `...` on the previous working deployment → **Instant Rollback / Promote to Production**.
- **Database:** Restore from your latest `mongodump` archive following [scripts/backup.md](scripts/backup.md).

### Rotating `JWT_SECRET` & Admin Password
- See [SECURITY.md](SECURITY.md) for `npm run gen:secret` + `JWT_SECRET` rotation instructions.
- Change Admin password anytime in **Dashboard → Profile → Change Password** (invalidates all older sessions across other devices immediately).

---

## (j) Masjid TV Signage Display (`/tv`) Setup Guide

Open `https://YOUR-DOMAIN/tv` on a dedicated lobby TV browser or kiosk box:

- **URL Query Options:**
  - `?theme=light` *(default is high-contrast emerald dark theme for low glare)*
  - `?ticker=off` *(hides bottom announcement ticker if preferred)*
- **Built-in TV Behavior:**
  - Uses server-synced clock (`Asia/Kolkata`), `Screen Wake Lock API` (when supported), `90s` subtle `±2px` pixel shift to prevent OLED/LED burn-in, daily silent reload at `03:00`, `60s` (`±10s` jitter) ETag polling, and automatic `localStorage` fallback with an `"Offline since HH:MM"` badge if Wi-Fi drops.
- **Recommended Kiosk Launch (Spare PC / Mini-PC with Chrome or Chromium):**
  ```bash
  chrome --kiosk --app=https://YOUR-DOMAIN/tv --noerrdialogs --disable-infobars --autoplay-policy=no-user-gesture-required
  ```
  - On Windows, create a shortcut in `shell:startup`; on Linux/Raspberry Pi, add it to autostart with screen blanking disabled.
- **TV Device Setup Tips:**
  - **Android TV / Chromecast with Google TV:** Install **TV Bro** or **Fully Kiosk Browser** (supports fullscreen immersive mode, disabling sleep, and auto-launching `https://YOUR-DOMAIN/tv` on boot).
  - **Amazon Fire TV / Fire Stick:** Use **Amazon Silk** (open menu → Request Desktop Site / Fullscreen, or enable **Keep Screen On** / **Stay Awake** in Developer Options + Launch on Boot).
- **Press `F`** inside `/tv` or click the top-right fullscreen button to toggle fullscreen interactively.
- **Before Enabling `AUTO` Prayer Mode:** Run migration `002-prayer-v2` (after `mongodump`) and complete [docs/IMAM-VERIFICATION.md](docs/IMAM-VERIFICATION.md) with your Imam.
