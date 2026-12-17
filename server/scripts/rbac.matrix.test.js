import 'dotenv/config';
import { ROLES } from '../src/config/constants.js';
import { listRegisteredApiRoutes } from '../src/routes/index.js';

/**
 * Automated ENDPOINT x ROLE RBAC Matrix Verification + Live Router Coverage Check.
 * Safe inputs (invalid bodies or non-existent IDs) are used on write endpoints so real DB state is untouched.
 * Also asserts 100% of registered non-dev Express routes appear in this matrix.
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
  // Health & Auth
  {
    routeKey: 'GET /api/health',
    method: 'GET',
    path: '/health',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/health/ready',
    method: 'GET',
    path: '/health/ready',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, ADMIN: 200 },
  },
  {
    routeKey: 'POST /api/auth/register',
    method: 'POST',
    path: '/auth/register',
    body: { name: 'X' },
    expected: { GUEST: 400, MEMBER: 400, IMAM: 400, ADMIN: 400 },
  },
  {
    routeKey: 'POST /api/auth/login',
    method: 'POST',
    path: '/auth/login',
    body: { email: 'bad' },
    expected: { GUEST: 400, MEMBER: 400, IMAM: 400, ADMIN: 400 },
  },
  {
    routeKey: 'POST /api/auth/logout',
    method: 'POST',
    path: '/auth/logout',
    // Stateless cookie clear endpoint without touching active test cookies if called without credentials stored
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/auth/me',
    method: 'GET',
    path: '/auth/me',
    expected: { GUEST: 401, MEMBER: 200, IMAM: 200, ADMIN: 200 },
  },

  // Profile
  {
    routeKey: 'GET /api/profile',
    method: 'GET',
    path: '/profile',
    expected: { GUEST: 401, MEMBER: 200, IMAM: 200, ADMIN: 200 },
  },
  {
    routeKey: 'PATCH /api/profile',
    method: 'PATCH',
    path: '/profile',
    body: { email: 'forbidden@example.com' },
    expected: { GUEST: 401, MEMBER: 400, IMAM: 400, ADMIN: 400 },
  },
  {
    routeKey: 'PATCH /api/profile/password',
    method: 'PATCH',
    path: '/profile/password',
    body: { currentPassword: '', newPassword: 'short' },
    expected: { GUEST: 401, MEMBER: 400, IMAM: 400, ADMIN: 400 },
  },

  // Users (Admin only)
  {
    routeKey: 'GET /api/users',
    method: 'GET',
    path: '/users',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/users/stats',
    method: 'GET',
    path: '/users/stats',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 200 },
  },
  {
    routeKey: 'POST /api/users',
    method: 'POST',
    path: '/users',
    body: { name: 'X' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 400 },
  },
  {
    routeKey: 'GET /api/users/:id',
    method: 'GET',
    path: `/users/${MISSING_ID}`,
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 404 },
  },
  {
    routeKey: 'PATCH /api/users/:id',
    method: 'PATCH',
    path: `/users/${MISSING_ID}`,
    body: { name: 'X' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 400 },
  },
  {
    routeKey: 'PATCH /api/users/:id/role',
    method: 'PATCH',
    path: `/users/${MISSING_ID}/role`,
    body: { role: ROLES.MEMBER },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 404 },
  },
  {
    routeKey: 'PATCH /api/users/:id/status',
    method: 'PATCH',
    path: `/users/${MISSING_ID}/status`,
    body: { isActive: false },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 404 },
  },
  {
    routeKey: 'POST /api/users/:id/reset-password',
    method: 'POST',
    path: `/users/${MISSING_ID}/reset-password`,
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 404 },
  },

  // Prayer Times
  {
    routeKey: 'GET /api/prayer-times',
    method: 'GET',
    path: '/prayer-times',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, ADMIN: 200 },
  },
  {
    routeKey: 'PUT /api/prayer-times',
    method: 'PUT',
    path: '/prayer-times',
    body: { prayers: [] },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, ADMIN: 400 },
  },
  {
    routeKey: 'PATCH /api/prayer-times/:name',
    method: 'PATCH',
    path: '/prayer-times/FAJR',
    body: { azaanTime: '06:00', jamaatTime: '05:00' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, ADMIN: 400 },
  },

  // Announcements
  {
    routeKey: 'GET /api/announcements',
    method: 'GET',
    path: '/announcements',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/announcements/:id',
    method: 'GET',
    path: `/announcements/${MISSING_ID}`,
    expected: { GUEST: 404, MEMBER: 404, IMAM: 404, ADMIN: 404 },
  },
  {
    routeKey: 'POST /api/announcements',
    method: 'POST',
    path: '/announcements',
    body: { title: 'Hi' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, ADMIN: 400 },
  },
  {
    routeKey: 'PATCH /api/announcements/:id',
    method: 'PATCH',
    path: `/announcements/${MISSING_ID}`,
    body: { title: 'Hi' },
    expected: { GUEST: 401, MEMBER: 403, IMAM: 400, ADMIN: 400 },
  },
  {
    routeKey: 'DELETE /api/announcements/:id',
    method: 'DELETE',
    path: `/announcements/${MISSING_ID}`,
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 404 },
  },

  // Settings & Image Uploads
  {
    routeKey: 'GET /api/settings',
    method: 'GET',
    path: '/settings',
    expected: { GUEST: 200, MEMBER: 200, IMAM: 200, ADMIN: 200 },
  },
  {
    routeKey: 'GET /api/settings/admin-meta',
    method: 'GET',
    path: '/settings/admin-meta',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 200 },
  },
  {
    routeKey: 'PATCH /api/settings',
    method: 'PATCH',
    path: '/settings',
    body: {},
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 400 },
  },
  {
    routeKey: 'POST /api/settings/images/:kind',
    method: 'POST',
    path: '/settings/images/hero',
    // No file attached: middleware still runs protect -> permission -> upload -> controller (400)
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 400 },
  },
  {
    routeKey: 'DELETE /api/settings/images/:kind',
    method: 'DELETE',
    path: '/settings/images/invalidkind',
    expected: { GUEST: 401, MEMBER: 403, IMAM: 403, ADMIN: 400 },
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
  console.log(`\nRunning Phase 9 Endpoint x Role Matrix against ${BASE_URL}\n`);

  // 1. Assert complete Express router introspection coverage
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
    ADMIN: '',
  };

  try {
    // Setup Admin, Member, Imam cookies
    const adminRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD }),
    });
    if (adminRes.status !== 200) throw new Error('Admin login failed');
    adminCookie = extractTokenCookie(adminRes);
    cookiesByRole.ADMIN = adminCookie;

    for (const roleKey of ['MEMBER', 'IMAM']) {
      const email = `matrix.${roleKey.toLowerCase()}.${Date.now()}@test.local`;
      const reg = await fetch(`${BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Matrix ${roleKey}`,
          email,
          password: 'Password123!',
        }),
      });
      const regData = await reg.json();
      if (reg.status !== 201) throw new Error(`Failed registering ${roleKey}`);
      const userId = regData.data.user._id;
      createdUserIds.push(userId);
      cookiesByRole[roleKey] = extractTokenCookie(reg);

      if (roleKey === 'IMAM') {
        const promote = await fetch(`${BASE_URL}/users/${userId}/role`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ role: ROLES.IMAM }),
        });
        if (promote.status !== 200) throw new Error('Failed promoting IMAM');
      }
    }

    const rolesOrder = ['GUEST', 'MEMBER', 'IMAM', 'ADMIN'];
    let mismatches = 0;

    console.log(
      `${'ENDPOINT'.padEnd(38)} | ${rolesOrder.map((r) => r.padEnd(11)).join(' | ')}`
    );
    console.log('-'.repeat(94));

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
            ? `PASS (${res.status})`.padEnd(11)
            : `FAIL ${res.status}!=${expectedStatus}`.padEnd(11)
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
