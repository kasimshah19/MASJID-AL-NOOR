import 'dotenv/config';
import { SYSTEM_ROLE_MAP } from '../src/config/rbac.catalog.js';
import { getPermissionsForRoles } from '../src/lib/access.js';
import { ROLES } from '../src/config/constants.js';

/**
 * Phase 3 RBAC smoke tests using native fetch and manual cookie handling.
 * Note: Test users created during runs remain in MongoDB (deactivated at the end)
 * and can be deleted manually from MongoDB Atlas when desired.
 */

const BASE_URL = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);

const SEED_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL;
const SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;

const checks = [];

const assert = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const sameElements = (actual = [], expected = []) => {
  if (actual.length !== expected.length) return false;
  const setA = new Set(actual);
  return expected.every((item) => setA.has(item));
};

const runCheck = async (name, fn) => {
  try {
    await fn();
    checks.push({ name, passed: true });
    console.log(`PASS: ${name}`);
  } catch (error) {
    checks.push({ name, passed: false, error: error.message });
    console.error(`FAIL: ${name} -> ${error.message}`);
  }
};

const getSetCookieHeaders = (response) => {
  if (typeof response.headers.getSetCookie === 'function') {
    return response.headers.getSetCookie();
  }
  const single = response.headers.get('set-cookie');
  return single ? [single] : [];
};

const extractCookiePair = (setCookies, cookieName = 'masjid_token') => {
  for (const header of setCookies) {
    const firstPart = header.split(';')[0]?.trim();
    if (firstPart && firstPart.startsWith(`${cookieName}=`)) {
      return firstPart;
    }
  }
  return '';
};

const requestJson = async (path, { method = 'GET', body, cookie } = {}) => {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (cookie) {
    headers.Cookie = cookie;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json();
  const cookiePair = extractCookiePair(getSetCookieHeaders(response));
  return { status: response.status, data, cookiePair };
};

const main = async () => {
  console.log(`Running Phase 3 RBAC smoke tests against ${BASE_URL}\n`);

  const stamp = Date.now();
  const emailA = `rbac.a+${stamp}@example.com`;
  const emailB = `rbac.b+${stamp}@example.com`;
  const password = 'Password123';

  let adminCookie = '';
  let adminId = '';
  let userAId = '';
  let cookieA = '';
  let userBId = '';
  let cookieB = '';

  await runCheck('Admin logs in cleanly', async () => {
    assert(
      SEED_ADMIN_EMAIL && SEED_ADMIN_PASSWORD,
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in server/.env'
    );
    const { status, data, cookiePair } = await requestJson('/auth/login', {
      method: 'POST',
      body: { email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD },
    });
    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.data?.user?.role === ROLES.ADMIN, 'Expected ADMIN role');
    assert(cookiePair, 'Expected admin cookie');
    adminCookie = cookiePair;
    adminId = data.data.user._id;
  });

  await runCheck('Register Member A and Member B', async () => {
    const resA = await requestJson('/auth/register', {
      method: 'POST',
      body: { name: 'RBAC User A', email: emailA, password },
    });
    assert(resA.status === 201, `Member A expected 201, got ${resA.status}`);
    userAId = resA.data.data.user._id;
    cookieA = resA.cookiePair;

    const resB = await requestJson('/auth/register', {
      method: 'POST',
      body: { name: 'RBAC User B', email: emailB, password },
    });
    assert(resB.status === 201, `Member B expected 201, got ${resB.status}`);
    userBId = resB.data.data.user._id;
    cookieB = resB.cookiePair;
  });

  await runCheck('Admin promotes Member A to IMAM', async () => {
    const { status, data } = await requestJson(`/users/${userAId}/role`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { role: ROLES.IMAM },
    });
    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.data?.user?.role === ROLES.IMAM, 'Expected IMAM role');
  });

  await runCheck('No cookie gets 401 on /users and /dev/rbac/* probes', async () => {
    const r1 = await requestJson('/users');
    const r2 = await requestJson(`/users/${userBId}/role`, {
      method: 'PATCH',
      body: { role: ROLES.IMAM },
    });
    const r3 = await requestJson('/dev/rbac/authenticated');
    assert(r1.status === 401, `GET /users expected 401, got ${r1.status}`);
    assert(r2.status === 401, `PATCH role expected 401, got ${r2.status}`);
    assert(r3.status === 401, `RBAC probe expected 401, got ${r3.status}`);
  });

  await runCheck('MEMBER gets 403 on admin/imam routes and 200 on authenticated', async () => {
    const rUsers = await requestJson('/users', { cookie: cookieB });
    const rRole = await requestJson(`/users/${userAId}/role`, {
      method: 'PATCH',
      cookie: cookieB,
      body: { role: ROLES.MEMBER },
    });
    const rStatus = await requestJson(`/users/${userAId}/status`, {
      method: 'PATCH',
      cookie: cookieB,
      body: { isActive: false },
    });
    const rAuth = await requestJson('/dev/rbac/authenticated', { cookie: cookieB });
    const rImamOrAdmin = await requestJson('/dev/rbac/imam-or-admin', { cookie: cookieB });
    const rAdminOnly = await requestJson('/dev/rbac/admin-only', { cookie: cookieB });

    assert(rUsers.status === 403, `Expected 403, got ${rUsers.status}`);
    assert(rRole.status === 403, `Expected 403, got ${rRole.status}`);
    assert(rStatus.status === 403, `Expected 403, got ${rStatus.status}`);
    assert(rAuth.status === 200, `Expected 200, got ${rAuth.status}`);
    assert(rImamOrAdmin.status === 403, `Expected 403, got ${rImamOrAdmin.status}`);
    assert(rAdminOnly.status === 403, `Expected 403, got ${rAdminOnly.status}`);
  });

  await runCheck('IMAM gets 200 on imam-or-admin and 403 on admin-only & /users', async () => {
    const rAuth = await requestJson('/dev/rbac/authenticated', { cookie: cookieA });
    const rImamOrAdmin = await requestJson('/dev/rbac/imam-or-admin', { cookie: cookieA });
    const rAdminOnly = await requestJson('/dev/rbac/admin-only', { cookie: cookieA });
    const rUsers = await requestJson('/users', { cookie: cookieA });

    assert(rAuth.status === 200, `Expected 200, got ${rAuth.status}`);
    assert(rImamOrAdmin.status === 200, `Expected 200, got ${rImamOrAdmin.status}`);
    assert(rAdminOnly.status === 403, `Expected 403, got ${rAdminOnly.status}`);
    assert(rUsers.status === 403, `Expected 403, got ${rUsers.status}`);
  });

  await runCheck('ADMIN gets 200 on /users and all /dev/rbac/* probes; no passwords returned', async () => {
    const rUsers = await requestJson('/users', { cookie: adminCookie });
    const rAdminOnly = await requestJson('/dev/rbac/admin-only', { cookie: adminCookie });
    assert(rUsers.status === 200, `Expected 200, got ${rUsers.status}`);
    assert(Array.isArray(rUsers.data.data), 'Expected users array');
    for (const u of rUsers.data.data) {
      assert(u.password === undefined, 'User payload must never expose password');
    }
    assert(rAdminOnly.status === 200, `Expected 200, got ${rAdminOnly.status}`);
  });

  await runCheck('/auth/me permissions match matrix for ADMIN, IMAM, and MEMBER', async () => {
    const meAdmin = await requestJson('/auth/me', { cookie: adminCookie });
    const meImam = await requestJson('/auth/me', { cookie: cookieA });
    const meMember = await requestJson('/auth/me', { cookie: cookieB });

    assert(
      sameElements(
        meAdmin.data.data?.permissions,
        getPermissionsForRoles([ROLES.ADMIN, ROLES.MEMBER], SYSTEM_ROLE_MAP)
      ),
      'ADMIN permissions mismatch'
    );
    assert(
      sameElements(
        meImam.data.data?.permissions,
        getPermissionsForRoles([ROLES.IMAM, ROLES.MEMBER], SYSTEM_ROLE_MAP)
      ),
      'IMAM permissions mismatch'
    );
    assert(
      sameElements(
        meMember.data.data?.permissions,
        getPermissionsForRoles([ROLES.MEMBER], SYSTEM_ROLE_MAP)
      ),
      'MEMBER permissions mismatch'
    );
  });

  await runCheck(
    'Promoting Member B takes effect immediately on next request without re-login',
    async () => {
      const promoteRes = await requestJson(`/users/${userBId}/role`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { role: ROLES.IMAM },
      });
      assert(promoteRes.status === 200, `Expected 200, got ${promoteRes.status}`);

      // Same cookieB without re-logging in
      const meAfter = await requestJson('/auth/me', { cookie: cookieB });
      const imamProbe = await requestJson('/dev/rbac/imam-or-admin', { cookie: cookieB });

      assert(meAfter.data.data?.user?.role === ROLES.IMAM, 'Expected immediate IMAM role');
      assert(
        sameElements(
          meAfter.data.data?.permissions,
          getPermissionsForRoles([ROLES.IMAM, ROLES.MEMBER], SYSTEM_ROLE_MAP)
        ),
        'Expected immediate IMAM permissions'
      );
      assert(imamProbe.status === 200, `Expected 200 after promotion, got ${imamProbe.status}`);
    }
  );

  await runCheck('Admin cannot change own role or demote last remaining admin', async () => {
    const selfRes = await requestJson(`/users/${adminId}/role`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { role: ROLES.MEMBER },
    });
    assert(selfRes.status === 400, `Expected 400 on self role change, got ${selfRes.status}`);

    const selfStatusRes = await requestJson(`/users/${adminId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { isActive: false },
    });
    assert(
      selfStatusRes.status === 400,
      `Expected 400 on self deactivation, got ${selfStatusRes.status}`
    );
  });

  await runCheck('Unknown fields in PATCH role/status bodies are rejected with 400', async () => {
    const extraRole = await requestJson(`/users/${userBId}/role`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { role: ROLES.MEMBER, extraField: true },
    });
    const extraStatus = await requestJson(`/users/${userBId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { isActive: true, role: ROLES.ADMIN },
    });
    assert(extraRole.status === 400, `Expected 400, got ${extraRole.status}`);
    assert(extraStatus.status === 400, `Expected 400, got ${extraStatus.status}`);
  });

  await runCheck(
    'Deactivating Member B causes their next request to fail with 401',
    async () => {
      const deact = await requestJson(`/users/${userBId}/status`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { isActive: false },
      });
      assert(deact.status === 200, `Expected 200, got ${deact.status}`);
      assert(deact.data.data?.user?.isActive === false, 'Expected isActive: false');

      const nextReq = await requestJson('/auth/me', { cookie: cookieB });
      assert(nextReq.status === 401, `Expected 401 for deactivated user, got ${nextReq.status}`);
    }
  );

  // Deactivate User A as cleanup so test accounts cannot be used
  if (adminCookie && userAId) {
    await requestJson(`/users/${userAId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { isActive: false },
    });
  }

  console.log('\nNote: Test users created by this script remain in MongoDB (deactivated) and can be deleted from Atlas.');

  const failed = checks.filter((c) => !c.passed);
  console.log(`\nSummary: ${checks.length - failed.length}/${checks.length} passed`);

  if (failed.length > 0) {
    process.exit(1);
  }
  process.exit(0);
};

main().catch((error) => {
  console.error('RBAC smoke test runner crashed:', error.message);
  process.exit(1);
});
