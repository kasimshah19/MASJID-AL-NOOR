import 'dotenv/config';
import { ROLES } from '../src/config/constants.js';
import { listRegisteredApiRoutes } from '../src/routes/index.js';

/**
 * Phase 10 Endpoint x Role Matrix Verification (6 role columns across every registered route).
 * Uses safe invalid payloads or non-existent ObjectIds so no production/dev data is altered.
 */

const BASE_URL = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);
const SEED_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL;
const SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;
const MISSING_ID = '000000000000000000000000';

const createdUserIds = [];

const ROUTE_MATRIX = [
  // Health
  {
    routeKey: 'GET /api/health',
    method: 'GET',
    path: '/health',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/health/ready',
    method: 'GET',
    path: '/health/ready',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },

  // Auth
  {
    routeKey: 'POST /api/auth/register',
    method: 'POST',
    path: '/auth/register',
    body: { name: 'X' },
    expected: { GUEST: 400, MEMBER: 400, IMAM: 400, AUDITOR: 400, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'POST /api/auth/login',
    method: 'POST',
    path: '/auth/login',
    body: { email: 'bad' },
    expected: { GUEST: 400, MEMBER: 400, IMAM: 400, AUDITOR: 400, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'POST /api/auth/logout',
    method: 'POST',
    path: '/auth/logout',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/auth/me',
    method: 'GET',
    path: '/auth/me',
    expected: { GUEST: 401, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },

  // Profile
  {
    routeKey: 'GET /api/profile',
    method: 'GET',
    path: '/profile',
    expected: { GUEST: 401, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'PATCH /api/profile',
    method: 'PATCH',
    path: '/profile',
    body: { email: 'forbidden@example.com' },
    expected: { GUEST: 401, MEMBER: 400, IMAM: 400, AUDITOR: 400, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'PATCH /api/profile/password',
    method: 'PATCH',
    path: '/profile/password',
    body: { currentPassword: '', newPassword: 'short' },
    expected: { GUEST: 401, MEMBER: 400, IMAM: 400, AUDITOR: 400, IMAM_AUDITOR: 400, ADMIN: 400 },
  },

  // Users
  {
    routeKey: 'GET /api/users',
    method: 'GET',
    path: '/users',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/users/stats',
    method: 'GET',
    path: '/users/stats',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 200 },
  },
  {
    routeKey: 'POST /api/users',
    method: 'POST',
    path: '/users',
    body: { name: 'X' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 400 },
  },
  {
    routeKey: 'GET /api/users/:id',
    method: 'GET',
    path: `/users/${MISSING_ID}`,
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 404 },
  },
  {
    routeKey: 'PATCH /api/users/:id',
    method: 'PATCH',
    path: `/users/${MISSING_ID}`,
    body: { name: 'X' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 400 },
  },
  {
    routeKey: 'PUT /api/users/:id/roles',
    method: 'PUT',
    path: `/users/${MISSING_ID}/roles`,
    body: { roles: [ROLES.MEMBER] },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 404 },
  },
  {
    routeKey: 'PATCH /api/users/:id/role',
    method: 'PATCH',
    path: `/users/${MISSING_ID}/role`,
    body: { role: ROLES.MEMBER },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 404 },
  },
  {
    routeKey: 'PATCH /api/users/:id/status',
    method: 'PATCH',
    path: `/users/${MISSING_ID}/status`,
    body: { isActive: false },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 404 },
  },
  {
    routeKey: 'POST /api/users/:id/reset-password',
    method: 'POST',
    path: `/users/${MISSING_ID}/reset-password`,
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 404 },
  },

  // Roles (Read-only catalog)
  {
    routeKey: 'GET /api/roles',
    method: 'GET',
    path: '/roles',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/roles/permissions',
    method: 'GET',
    path: '/roles/permissions',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 200 },
  },

  // Audit Logs (ADMIN + AUDITOR read-only)
  {
    routeKey: 'GET /api/audit-logs/actions',
    method: 'GET',
    path: '/audit-logs/actions',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/audit-logs',
    method: 'GET',
    path: '/audit-logs',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/audit-logs/:id',
    method: 'GET',
    path: `/audit-logs/${MISSING_ID}`,
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 404, IMAM_AUDITOR: 404, ADMIN: 404 },
  },

  // Prayer Times & Smart Namaz v2
  {
    routeKey: 'GET /api/prayer-times',
    method: 'GET',
    path: '/prayer-times',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/prayer-times/schedule',
    method: 'GET',
    path: '/prayer-times/schedule',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/prayer-times/schedule/month',
    method: 'GET',
    path: '/prayer-times/schedule/month',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'PUT /api/prayer-times',
    method: 'PUT',
    path: '/prayer-times',
    body: { prayers: [] },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'PATCH /api/prayer-times/:name',
    method: 'PATCH',
    path: '/prayer-times/FAJR',
    body: { azaanTime: '06:00', jamaatTime: '05:00' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },

  // Prayer Calculation Settings & Imam Verification
  {
    routeKey: 'GET /api/prayer-settings',
    method: 'GET',
    path: '/prayer-settings',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 200, AUDITOR: 403, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'PATCH /api/prayer-settings',
    method: 'PATCH',
    path: '/prayer-settings',
    body: {},
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'POST /api/prayer-settings/preview',
    method: 'POST',
    path: '/prayer-settings/preview',
    body: { days: 99 },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'POST /api/prayer-settings/verify',
    method: 'POST',
    path: '/prayer-settings/verify',
    body: { unexpected: true },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'PATCH /api/prayer-settings/mode',
    method: 'PATCH',
    path: '/prayer-settings/mode',
    body: { mode: 'INVALID' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },

  // Prayer Overrides
  {
    routeKey: 'GET /api/prayer-overrides',
    method: 'GET',
    path: '/prayer-overrides',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 200, AUDITOR: 403, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'POST /api/prayer-overrides',
    method: 'POST',
    path: '/prayer-overrides',
    body: { prayer: 'FAJR' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'PATCH /api/prayer-overrides/:id',
    method: 'PATCH',
    path: `/prayer-overrides/${MISSING_ID}`,
    body: {},
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'DELETE /api/prayer-overrides/:id',
    method: 'DELETE',
    path: `/prayer-overrides/${MISSING_ID}`,
    expected: { GUEST: 401, MEMBER: 403, IMAM: 404, AUDITOR: 403, IMAM_AUDITOR: 404, ADMIN: 404 },
  },

  // Ramadan, Hijri Calendar, Special Timings & Display TV
  {
    routeKey: 'GET /api/ramadan',
    method: 'GET',
    path: '/ramadan',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/calendar/hijri',
    method: 'GET',
    path: '/calendar/hijri',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/calendar/hijri/today',
    method: 'GET',
    path: '/calendar/hijri/today',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/calendar/confirmations',
    method: 'GET',
    path: '/calendar/confirmations',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 200, AUDITOR: 403, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'PUT /api/calendar/confirmations/:hijriYear/:hijriMonth',
    method: 'PUT',
    path: '/calendar/confirmations/1448/99',
    body: { startsOn: '2026-01-01', source: 'Test' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'DELETE /api/calendar/confirmations/:hijriYear/:hijriMonth',
    method: 'DELETE',
    path: '/calendar/confirmations/1448/99',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'GET /api/special-timings',
    method: 'GET',
    path: '/special-timings',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/special-timings/admin',
    method: 'GET',
    path: '/special-timings/admin',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 200, AUDITOR: 403, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'PUT /api/special-timings/:type/:hijriYear',
    method: 'PUT',
    path: '/special-timings/INVALID/1448',
    body: { status: 'DRAFT', sessions: [] },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'DELETE /api/special-timings/:type/:hijriYear',
    method: 'DELETE',
    path: '/special-timings/INVALID/1448',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'GET /api/display/tv',
    method: 'GET',
    path: '/display/tv',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },

  // Announcements + Soft Delete Trash
  {
    routeKey: 'GET /api/announcements',
    method: 'GET',
    path: '/announcements',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/announcements/trash',
    method: 'GET',
    path: '/announcements/trash',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/announcements/:id',
    method: 'GET',
    path: `/announcements/${MISSING_ID}`,
    expected: { GUEST: 404, MEMBER: 404, IMAM: 404, AUDITOR: 404, IMAM_AUDITOR: 404, ADMIN: 404 },
  },
  {
    routeKey: 'POST /api/announcements',
    method: 'POST',
    path: '/announcements',
    body: { title: 'Hi' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'PATCH /api/announcements/:id',
    method: 'PATCH',
    path: `/announcements/${MISSING_ID}`,
    body: { title: 'Hi' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, AUDITOR: 403, IMAM_AUDITOR: 400, ADMIN: 400 },
  },
  {
    routeKey: 'POST /api/announcements/:id/restore',
    method: 'POST',
    path: `/announcements/${MISSING_ID}/restore`,
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 404 },
  },
  {
    routeKey: 'DELETE /api/announcements/:id',
    method: 'DELETE',
    path: `/announcements/${MISSING_ID}`,
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 404 },
  },

  // Settings & Image Uploads
  {
    routeKey: 'GET /api/settings',
    method: 'GET',
    path: '/settings',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, AUDITOR: 200, IMAM_AUDITOR: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/settings/admin-meta',
    method: 'GET',
    path: '/settings/admin-meta',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 200 },
  },
  {
    routeKey: 'PATCH /api/settings',
    method: 'PATCH',
    path: '/settings',
    body: {},
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 400 },
  },
  {
    routeKey: 'POST /api/settings/images/:kind',
    method: 'POST',
    path: '/settings/images/hero',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 400 },
  },
  {
    routeKey: 'DELETE /api/settings/images/:kind',
    method: 'DELETE',
    path: '/settings/images/invalidkind',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, AUDITOR: 403, IMAM_AUDITOR: 403, ADMIN: 400 },
  },
];

const extractTokenCookie = (res) => {
  const headers =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie')]
        : [];

  for (const h of headers) {
    const pair = h.split(';')[0]?.trim();
    if (pair?.startsWith('masjid_token=')) return pair;
  }
  return '';
};

const run = async () => {
  console.log(`\nRunning Phase 10 Endpoint x Role Matrix against ${BASE_URL}\n`);

  const registeredRoutes = listRegisteredApiRoutes();
  const matrixKeys = new Set(ROUTE_MATRIX.map((r) => r.routeKey));
  const uncovered = registeredRoutes.filter((r) => !matrixKeys.has(r));

  if (uncovered.length > 0) {
    console.error('FAIL: Uncovered routes detected in Express router stack:');
    for (const r of uncovered) {
      console.error(`  - ${r}`);
    }
    process.exit(1);
  }
  console.log(`PASS: All ${registeredRoutes.length} registered API routes are covered by ROUTE_MATRIX\n`);

  let adminCookie = '';
  const cookiesByRole = {
    GUEST: '',
    MEMBER: '',
    IMAM: '',
    AUDITOR: '',
    IMAM_AUDITOR: '',
    ADMIN: '',
  };

  try {
    const adminRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD }),
    });
    if (adminRes.status !== 200) {
      const errBody = await adminRes.text().catch(() => '');
      throw new Error(`Admin login failed (${adminRes.status}): ${errBody}`);
    }
    adminCookie = extractTokenCookie(adminRes);
    cookiesByRole.ADMIN = adminCookie;

    const testAccounts = [
      { key: 'MEMBER', roles: null },
      { key: 'IMAM', roles: [ROLES.IMAM] },
      { key: 'AUDITOR', roles: [ROLES.AUDITOR] },
      { key: 'IMAM_AUDITOR', roles: [ROLES.IMAM, ROLES.AUDITOR] },
    ];

    for (const acc of testAccounts) {
      const email = `matrix.${acc.key.toLowerCase()}.${Date.now()}@test.local`;
      const reg = await fetch(`${BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Matrix ${acc.key}`,
          email,
          password: 'Password123!',
        }),
      });
      const regData = await reg.json();
      if (reg.status !== 201) throw new Error(`Failed registering ${acc.key}`);
      const userId = regData.data.user._id;
      createdUserIds.push(userId);
      cookiesByRole[acc.key] = extractTokenCookie(reg);

      if (acc.roles) {
        const promote = await fetch(`${BASE_URL}/users/${userId}/roles`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ roles: acc.roles }),
        });
        if (promote.status !== 200) throw new Error(`Failed assigning roles for ${acc.key}`);
      }
    }

    const rolesOrder = ['GUEST', 'MEMBER', 'IMAM', 'AUDITOR', 'IMAM_AUDITOR', 'ADMIN'];
    let mismatches = 0;

    console.log(
      `${'ENDPOINT'.padEnd(38)} | ${rolesOrder.map((r) => r.padEnd(12)).join(' | ')}`
    );
    console.log('-'.repeat(124));

    for (const entry of ROUTE_MATRIX) {
      const cells = [];

      for (const roleKey of rolesOrder) {
        const headers = {};
        if (cookiesByRole[roleKey]) {
          headers.Cookie = cookiesByRole[roleKey];
        }
        if (entry.body !== undefined) {
          headers['Content-Type'] = 'application/json';
        }

        const res = await fetch(`${BASE_URL}${entry.path}`, {
          method: entry.method,
          headers,
          body: entry.body !== undefined ? JSON.stringify(entry.body) : undefined,
        });

        const expectedStatus = entry.expected[roleKey];
        const ok = res.status === expectedStatus;
        if (!ok) mismatches += 1;

        cells.push(
          ok
            ? `PASS (${res.status})`.padEnd(12)
            : `FAIL ${res.status}!=${expectedStatus}`.padEnd(12)
        );
      }

      console.log(`${entry.routeKey.padEnd(38)} | ${cells.join(' | ')}`);
    }

    console.log('\n');
    if (mismatches > 0) {
      console.error(`Matrix verification FAILED with ${mismatches} mismatched cell(s).`);
      process.exit(1);
    }

    console.log(
      `PASS: All ${ROUTE_MATRIX.length * rolesOrder.length} matrix cells matched expectations cleanly.`
    );
  } finally {
    if (adminCookie && createdUserIds.length > 0) {
      for (const id of createdUserIds) {
        await fetch(`${BASE_URL}/users/${id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ isActive: false }),
        }).catch(() => {});
      }
    }
  }
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
