import 'dotenv/config';

/**
 * Production Read-Only Smoke Test (runs strictly against live HTTPS deployment).
 * Required env:
 *   API_BASE_URL=https://masjid-al-noor-dun.vercel.app/api (or Render URL/api)
 *   PROD_ADMIN_EMAIL=...
 *   PROD_ADMIN_PASSWORD=...
 * Optional env:
 *   CLIENT_URL=https://masjid-al-noor-dun.vercel.app
 *
 * Strictly READ-ONLY: never creates, updates, or deletes any document in production.
 */

const API_BASE_URL = (process.env.API_BASE_URL || '').replace(/\/+$/, '');
const CLIENT_URL = (process.env.CLIENT_URL || '').replace(/\/+$/, '');
const PROD_ADMIN_EMAIL = process.env.PROD_ADMIN_EMAIL || '';
const PROD_ADMIN_PASSWORD = process.env.PROD_ADMIN_PASSWORD || '';

if (!API_BASE_URL || !API_BASE_URL.startsWith('https://')) {
  console.error('Error: API_BASE_URL env variable is required and must start with https://');
  process.exit(1);
}

const checks = [];

const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

const runCheck = async (name, fn) => {
  try {
    await fn();
    checks.push({ name, status: 'PASS' });
    console.log(`PASS: ${name}`);
  } catch (err) {
    checks.push({ name, status: 'FAIL', error: err.message });
    console.error(`FAIL: ${name} -> ${err.message}`);
  }
};

const getSetCookies = (res) =>
  typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : res.headers.get('set-cookie')
    ? [res.headers.get('set-cookie')]
    : [];

const run = async () => {
  console.log(`\nRunning Production Smoke Test against ${API_BASE_URL}\n`);

  await runCheck('GET /health & /health/ready return 200', async () => {
    const h = await fetch(`${API_BASE_URL}/health`);
    const r = await fetch(`${API_BASE_URL}/health/ready`);
    assert(h.status === 200 && r.status === 200, `Expected 200, got ${h.status} / ${r.status}`);
  });

  await runCheck('Public GET endpoints (/settings, /prayer-times, /announcements) return 200', async () => {
    const [s, p, a] = await Promise.all([
      fetch(`${API_BASE_URL}/settings`),
      fetch(`${API_BASE_URL}/prayer-times`),
      fetch(`${API_BASE_URL}/announcements`),
    ]);
    assert(s.status === 200 && p.status === 200 && a.status === 200, 'Public GET failed');
  });

  await runCheck('Security headers & dev-route absence (404) verified', async () => {
    const res = await fetch(`${API_BASE_URL}/settings`);
    assert(Boolean(res.headers.get('strict-transport-security')), 'Missing HSTS');
    assert(res.headers.get('x-content-type-options') === 'nosniff', 'Missing nosniff');
    assert(!res.headers.get('x-powered-by'), 'X-Powered-By must be hidden');

    const devRes = await fetch(`${API_BASE_URL}/dev/rbac/admin-only`);
    assert(devRes.status === 404, `Dev route must be 404 in prod, got ${devRes.status}`);
  });

  if (CLIENT_URL) {
    await runCheck('CORS preflight approves CLIENT_URL and rejects evil origin', async () => {
      const okPre = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'OPTIONS',
        headers: {
          Origin: CLIENT_URL,
          'Access-Control-Request-Method': 'POST',
        },
      });
      assert(okPre.headers.get('access-control-allow-origin') === CLIENT_URL, 'CLIENT_URL not approved by CORS');

      const badPre = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://evil.example',
          'Access-Control-Request-Method': 'POST',
        },
      });
      assert(!badPre.headers.get('access-control-allow-origin'), 'Evil origin must not be approved');
    });
  }

  if (PROD_ADMIN_EMAIL && PROD_ADMIN_PASSWORD) {
    await runCheck('Production admin read-only flow (login -> /auth/me -> /users -> logout) & cookie flags', async () => {
      const loginRes = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: PROD_ADMIN_EMAIL, password: PROD_ADMIN_PASSWORD }),
      });
      assert(loginRes.status === 200, `Prod admin login failed (${loginRes.status})`);

      const rawCookie = getSetCookies(loginRes).find((c) => c.startsWith('masjid_token=')) || '';
      assert(/HttpOnly/i.test(rawCookie) && /Secure/i.test(rawCookie), 'Expected HttpOnly + Secure cookie');
      assert(/SameSite=(Lax|None)/i.test(rawCookie), 'Expected SameSite=Lax or None cookie');

      const cookiePair = rawCookie.split(';')[0];

      const meRes = await fetch(`${API_BASE_URL}/auth/me`, {
        headers: { Cookie: cookiePair },
      });
      assert(meRes.status === 200, 'Expected 200 on /auth/me');

      const usersRes = await fetch(`${API_BASE_URL}/users?limit=1`, {
        headers: { Cookie: cookiePair },
      });
      assert(usersRes.status === 200, 'Expected 200 on GET /users?limit=1');

      const logoutRes = await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: { Cookie: cookiePair },
      });
      assert(logoutRes.status === 200, 'Expected 200 on /auth/logout');
    });
  } else {
    console.log('NOTE: Skipping admin read-only checks (PROD_ADMIN_EMAIL / PROD_ADMIN_PASSWORD not set).');
  }

  const passed = checks.filter((c) => c.status === 'PASS').length;
  console.log(`\nProduction Smoke Summary: ${passed}/${checks.length} passed`);
  if (passed !== checks.length) {
    process.exit(1);
  }
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
