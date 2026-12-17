# Security Policy — MASJID AL-NOOR (مسجد النور)

## Reporting a Vulnerability

If you discover a security vulnerability, please **do not** open a public GitHub issue with exploit details.

- **Security Contact:** `[Placeholder: security@your-masjid-domain.example]`
- Please include steps to reproduce, affected endpoint/page, and impact assessment.

---

## How Secrets & Credentials Are Handled

- **No Secrets in Git:** `.env` files are git-ignored, scanned locally before releases via `cd server && npm run scan:secrets`, and must never be committed. Use `.env.example` / `.env.production.example` as templates only.
- **Passwords & Temporary Credentials:** User passwords are hashed with `bcryptjs` (cost factor 12). Admin-created or reset temporary passwords are generated using `crypto.randomInt`, hashed immediately, never stored in plaintext, never logged, and returned once with `Cache-Control: no-store`.
- **Stateless Session Cookies:** JWTs (`{ sub }` only) are stored exclusively in `httpOnly` cookies (`masjid_token`). Roles, permissions, activation status, and `passwordChangedAt` are re-verified from MongoDB on every request.
- **CORS & Sanitization:** Exact origin allowlisting (no `*` wildcard), Express 5-safe NoSQL `$`/`.` sanitization, prototype-pollution key rejection, `10kb` JSON limits, `415` non-JSON rejection, tiered IP rate limiting, and per-account failed-login throttling.

---

## Rotating `JWT_SECRET`

1. Generate a new 64-byte secret locally:
   ```bash
   cd server
   npm run gen:secret
   ```
2. Open **Render Dashboard → Service → Environment** and update `JWT_SECRET` with the newly generated string.
3. Click **Save Changes** (triggers automatic zero-downtime redeploy).
4. **Impact:** Because all active JWTs are verified against `JWT_SECRET`, **every existing user session across all browsers and devices will end immediately** upon restart; users simply sign in again to receive a fresh cookie.

---

## Rotating the MongoDB Atlas Password

1. In **MongoDB Atlas → Database Access**, edit the production application user (`readWrite` on your production database only).
2. Generate or update the strong password (**before** deleting anything, verify URL encoding if special characters are present).
3. Update `MONGODB_URI` in **Render Dashboard → Environment** and trigger a redeploy.
4. Confirm `/api/health/ready` returns HTTP `200 { "success": true, "status": "ready" }`.
