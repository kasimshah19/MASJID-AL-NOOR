import 'dotenv/config';

/**
 * Phase 2 authentication smoke tests using native fetch and manual cookie handling.
 * Note: Test users created during runs (test+<timestamp>@example.com) remain in MongoDB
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
      return { pair: firstPart, raw: header };
    }
  }
  return null;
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
  const setCookies = getSetCookieHeaders(response);
  return { status: response.status, data, setCookies };
};

const isClearedCookieHeader = (rawHeader) => {
  const lower = rawHeader.toLowerCase();
  if (lower.includes('max-age=0')) return true;
  const expiresMatch = /expires=([^;]+)/i.exec(rawHeader);
  if (expiresMatch) {
    const expiresDate = new Date(expiresMatch[1]);
    return !Number.isNaN(expiresDate.getTime()) && expiresDate.getTime() <= Date.now();
  }
  return false;
};

const main = async () => {
  console.log(`Running Phase 2 auth smoke tests against ${BASE_URL}\n`);

  const uniqueEmail = `test+${Date.now()}@example.com`;
  const testPassword = 'Password123';
  let activeCookie = '';
  let wrongPasswordMsg = '';

  await runCheck(
    'POST /auth/register creates MEMBER with HttpOnly cookie and no password',
    async () => {
      const { status, data, setCookies } = await requestJson('/auth/register', {
        method: 'POST',
        body: {
          name: 'Smoke Test Member',
          email: uniqueEmail,
          password: testPassword,
          phone: '1234567890',
        },
      });

      assert(status === 201, `Expected 201, got ${status}`);
      assert(data.success === true, 'Expected success: true');
      assert(data.data?.user?.role === 'MEMBER', 'Expected role MEMBER');
      assert(Array.isArray(data.data?.permissions), 'Expected permissions array');
      assert(data.data?.user?.password === undefined, 'Password must not be exposed');

      const cookieInfo = extractCookiePair(setCookies);
      assert(cookieInfo, 'Expected masjid_token Set-Cookie header');
      assert(
        cookieInfo.raw.toLowerCase().includes('httponly'),
        'Expected HttpOnly attribute on Set-Cookie'
      );
      activeCookie = cookieInfo.pair;
    }
  );

  await runCheck('POST /auth/register with role "ADMIN" cannot create admin', async () => {
    const { status, data } = await requestJson('/auth/register', {
      method: 'POST',
      body: {
        name: 'Spoof Attempt',
        email: `spoof+${Date.now()}@example.com`,
        password: testPassword,
        role: 'ADMIN',
      },
    });

    const isRejectedOrMember =
      status === 400 || (status === 201 && data.data?.user?.role === 'MEMBER');
    assert(
      isRejectedOrMember,
      `Expected 400 or MEMBER role, got status=${status} role=${data.data?.user?.role}`
    );
  });

  await runCheck('POST /auth/register duplicate email returns 409', async () => {
    const { status, data } = await requestJson('/auth/register', {
      method: 'POST',
      body: {
        name: 'Duplicate Member',
        email: uniqueEmail,
        password: testPassword,
      },
    });

    assert(status === 409, `Expected 409, got ${status}`);
    assert(data.success === false, 'Expected success: false');
  });

  await runCheck('POST /auth/login with valid credentials returns 200', async () => {
    const { status, data, setCookies } = await requestJson('/auth/login', {
      method: 'POST',
      body: { email: uniqueEmail, password: testPassword },
    });

    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.success === true, 'Expected success: true');
    assert(data.data?.user?.email === uniqueEmail, 'Expected matching email');
    assert(Array.isArray(data.data?.permissions), 'Expected permissions array');

    const cookieInfo = extractCookiePair(setCookies);
    assert(cookieInfo, 'Expected Set-Cookie on login');
    activeCookie = cookieInfo.pair;
  });

  await runCheck('POST /auth/login with wrong password returns 401', async () => {
    const { status, data } = await requestJson('/auth/login', {
      method: 'POST',
      body: { email: uniqueEmail, password: 'WrongPassword1' },
    });

    assert(status === 401, `Expected 401, got ${status}`);
    assert(data.success === false, 'Expected success: false');
    wrongPasswordMsg = data.message;
  });

  await runCheck(
    'POST /auth/login with unknown email returns 401 with identical message',
    async () => {
      const { status, data } = await requestJson('/auth/login', {
        method: 'POST',
        body: { email: `missing+${Date.now()}@example.com`, password: testPassword },
      });

      assert(status === 401, `Expected 401, got ${status}`);
      assert(
        data.message === wrongPasswordMsg,
        `Expected "${wrongPasswordMsg}", got "${data.message}"`
      );
    }
  );

  await runCheck('GET /auth/me with valid cookie returns 200 and user email', async () => {
    const { status, data } = await requestJson('/auth/me', { cookie: activeCookie });
    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.data?.user?.email === uniqueEmail, 'Expected matching user email');
    assert(Array.isArray(data.data?.permissions), 'Expected permissions array');
    assert(data.data?.user?.password === undefined, 'Password must not be exposed');
  });

  await runCheck('GET /auth/me without cookie returns 401', async () => {
    const { status, data } = await requestJson('/auth/me');
    assert(status === 401, `Expected 401, got ${status}`);
    assert(data.success === false, 'Expected success: false');
  });

  await runCheck('GET /auth/me with tampered token returns 401', async () => {
    const { status, data } = await requestJson('/auth/me', {
      cookie: 'masjid_token=tampered.invalid.token',
    });
    assert(status === 401, `Expected 401, got ${status}`);
    assert(data.success === false, 'Expected success: false');
  });

  await runCheck('POST /auth/logout returns 200 and clears masjid_token cookie', async () => {
    const { status, data, setCookies } = await requestJson('/auth/logout', {
      method: 'POST',
      cookie: activeCookie,
    });

    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.success === true, 'Expected success: true');

    const cookieInfo = extractCookiePair(setCookies);
    assert(cookieInfo, 'Expected Set-Cookie header clearing masjid_token');
    assert(
      isClearedCookieHeader(cookieInfo.raw),
      `Expected cleared cookie (Max-Age=0 or past Expires), got: ${cookieInfo.raw}`
    );
  });

  await runCheck('GET /prayer-times still works publicly without cookie', async () => {
    const { status, data } = await requestJson('/prayer-times');
    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.success === true, 'Expected success: true');
  });

  await runCheck('POST /auth/login as seeded Admin returns role ADMIN', async () => {
    assert(
      SEED_ADMIN_EMAIL && SEED_ADMIN_PASSWORD,
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in server/.env'
    );

    const { status, data } = await requestJson('/auth/login', {
      method: 'POST',
      body: { email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD },
    });

    assert(status === 200, `Expected 200, got ${status}`);
    assert(data.data?.user?.role === 'ADMIN', `Expected ADMIN, got ${data.data?.user?.role}`);
  });

  const failed = checks.filter((c) => !c.passed);
  console.log(`\nSummary: ${checks.length - failed.length}/${checks.length} passed`);

  if (failed.length > 0) {
    process.exit(1);
  }
  process.exit(0);
};

main().catch((error) => {
  console.error('Auth smoke test runner crashed:', error.message);
  process.exit(1);
});
