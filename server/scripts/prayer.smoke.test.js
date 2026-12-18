import 'dotenv/config';
import { ROLES, TIME_24H_REGEX } from '../src/config/constants.js';

/**
 * Phase 5 Prayer Times smoke tests using native fetch and manual cookie handling.
 * Snapshots initial prayer times before running and restores them in a finally block.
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
  console.log(`Running Phase 5 Prayer Times smoke tests against ${BASE_URL}\n`);

  const stamp = Date.now();
  const password = 'Password123';

  let adminCookie = '';
  let imamCookie = '';
  let imamId = '';
  let memberCookie = '';
  let memberId = '';
  let snapshotPrayers = null;

  try {
    // Snapshot initial prayer times first so we restore them cleanly at the end
    const snapRes = await requestJson('/prayer-times');
    assert(snapRes.status === 200, 'Failed to snapshot initial prayer times');
    snapshotPrayers = snapRes.data.data.prayers.map((p) => ({
      name: p.name,
      azaanTime: p.azaanTime,
      jamaatTime: p.jamaatTime,
    }));

    await runCheck('Guest GET /prayer-times returns full shape', async () => {
      const { status, data } = await requestJson('/prayer-times');
      assert(status === 200, `Expected 200, got ${status}`);
      assert(data.success === true, 'Expected success: true');
      const d = data.data;
      assert(Array.isArray(d.prayers) && d.prayers.length === 6, 'Expected 6 prayers');
      for (let i = 0; i < d.prayers.length; i += 1) {
        assert(TIME_24H_REGEX.test(d.prayers[i].azaanTime), 'Invalid azaanTime');
        assert(TIME_24H_REGEX.test(d.prayers[i].jamaatTime), 'Invalid jamaatTime');
        if (i > 0) assert(d.prayers[i].order > d.prayers[i - 1].order, 'Not sorted');
      }
      assert(d.nextPrayer && typeof d.nextPrayer.secondsUntil === 'number', 'Expected nextPrayer');
      assert(typeof d.serverTime === 'string', 'Expected serverTime');
      assert(typeof d.timeZone === 'string', 'Expected timeZone');
    });

    await runCheck('Setup Admin, Imam, and Member accounts', async () => {
      const adminLogin = await requestJson('/auth/login', {
        method: 'POST',
        body: { email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD },
      });
      assert(adminLogin.status === 200, 'Admin login failed');
      adminCookie = adminLogin.cookiePair;

      const imamReg = await requestJson('/auth/register', {
        method: 'POST',
        body: { name: 'Prayer Imam', email: `prayer.imam+${stamp}@example.com`, password },
      });
      assert(imamReg.status === 201, 'Imam register failed');
      imamId = imamReg.data.data.user._id;
      imamCookie = imamReg.cookiePair;

      const promote = await requestJson(`/users/${imamId}/role`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { role: ROLES.IMAM },
      });
      assert(promote.status === 200, 'Promote to IMAM failed');

      const memberReg = await requestJson('/auth/register', {
        method: 'POST',
        body: { name: 'Prayer Member', email: `prayer.member+${stamp}@example.com`, password },
      });
      assert(memberReg.status === 201, 'Member register failed');
      memberId = memberReg.data.data.user._id;
      memberCookie = memberReg.cookiePair;
    });

    await runCheck('Guest gets 401 and MEMBER gets 403 on PUT/PATCH', async () => {
      const g1 = await requestJson('/prayer-times', {
        method: 'PUT',
        body: { prayers: snapshotPrayers },
      });
      const g2 = await requestJson('/prayer-times/FAJR', {
        method: 'PATCH',
        body: { azaanTime: '05:10', jamaatTime: '05:40' },
      });
      const m1 = await requestJson('/prayer-times', {
        method: 'PUT',
        cookie: memberCookie,
        body: { prayers: snapshotPrayers },
      });
      const m2 = await requestJson('/prayer-times/FAJR', {
        method: 'PATCH',
        cookie: memberCookie,
        body: { azaanTime: '05:10', jamaatTime: '05:40' },
      });
      assert(g1.status === 401 && g2.status === 401, 'Expected 401 for guest');
      assert(m1.status === 403 && m2.status === 403, 'Expected 403 for MEMBER');
    });

    // Derive season-safe FAJR times from today's sunrise (-25m azaan, -12m jamaat) so Rule 1/3 hold year-round
    const schedRes = await requestJson('/prayer-times/schedule');
    const sunrise = schedRes.data?.data?.sunrise || '06:30';
    const [srH, srM] = sunrise.split(':').map(Number);
    const toHHmm = (mins) =>
      `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    const safeFajrAzaan = toHHmm(srH * 60 + srM - 25);
    const safeFajrJamaat = toHHmm(srH * 60 + srM - 12);

    await runCheck('IMAM updates FAJR via PATCH and public GET reflects change without email exposure', async () => {
      const patchRes = await requestJson('/prayer-times/fajr', {
        method: 'PATCH',
        cookie: imamCookie,
        body: { azaanTime: safeFajrAzaan, jamaatTime: safeFajrJamaat },
      });
      assert(patchRes.status === 200, `Expected 200, got ${patchRes.status}`);
      assert(patchRes.data.data?.prayer?.updatedBy?.name === 'Prayer Imam', 'Expected updatedBy name');

      const getRes = await requestJson('/prayer-times');
      const fajr = getRes.data.data.prayers.find((p) => p.name === 'FAJR');
      assert(
        fajr.azaanTime === safeFajrAzaan && fajr.jamaatTime === safeFajrJamaat,
        'Expected updated FAJR times'
      );
      const rawString = JSON.stringify(getRes.data);
      assert(!rawString.includes('@') && !rawString.includes('password'), 'Must never expose emails or passwords');
    });

    await runCheck('ADMIN updates via PUT bulk and unchanged payload returns 200', async () => {
      const modified = snapshotPrayers.map((p) =>
        p.name === 'ZUHR' ? { ...p, azaanTime: '13:05', jamaatTime: '13:35' } : p
      );
      const putRes = await requestJson('/prayer-times', {
        method: 'PUT',
        cookie: adminCookie,
        body: { prayers: modified },
      });
      assert(putRes.status === 200, `Expected 200, got ${putRes.status}`);
      const zuhr = putRes.data.data.prayers.find((p) => p.name === 'ZUHR');
      assert(zuhr.azaanTime === '13:05' && zuhr.jamaatTime === '13:35', 'Expected updated ZUHR');

      // No-op update
      const noopRes = await requestJson('/prayer-times', {
        method: 'PUT',
        cookie: adminCookie,
        body: { prayers: modified },
      });
      assert(noopRes.status === 200, 'Expected 200 on unchanged payload');
    });

    await runCheck('Validation failures return 400 and failed bulk changes nothing', async () => {
      const before = (await requestJson('/prayer-times')).data.data.prayers;

      const badOrder = await requestJson('/prayer-times/FAJR', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { azaanTime: '05:45', jamaatTime: '05:15' },
      });
      const badFormat = await requestJson('/prayer-times/FAJR', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { azaanTime: '25:99', jamaatTime: '05:45' },
      });
      const badName = await requestJson('/prayer-times/INVALID', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { azaanTime: '05:15', jamaatTime: '05:45' },
      });
      const badExtra = await requestJson('/prayer-times/FAJR', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { azaanTime: '05:15', jamaatTime: '05:45', order: 9 },
      });

      const bulkWithOneInvalid = snapshotPrayers.map((p, idx) =>
        idx === 0
          ? { ...p, azaanTime: '04:00', jamaatTime: '04:30' }
          : idx === 2
          ? { ...p, azaanTime: '17:00', jamaatTime: '16:30' }
          : p
      );
      const badBulk = await requestJson('/prayer-times', {
        method: 'PUT',
        cookie: adminCookie,
        body: { prayers: bulkWithOneInvalid },
      });

      const dupBulk = await requestJson('/prayer-times', {
        method: 'PUT',
        cookie: adminCookie,
        body: { prayers: [snapshotPrayers[0], ...snapshotPrayers.slice(0, 5)] },
      });

      assert(badOrder.status === 400, 'Expected 400 for jamaat < azaan');
      assert(badFormat.status === 400, 'Expected 400 for invalid HH:mm');
      assert(badName.status === 400, 'Expected 400 for invalid prayer name');
      assert(badExtra.status === 400, 'Expected 400 for unknown field');
      assert(badBulk.status === 400, 'Expected 400 for invalid bulk item');
      assert(dupBulk.status === 400, 'Expected 400 for duplicate prayer in bulk');

      const after = (await requestJson('/prayer-times')).data.data.prayers;
      assert(
        JSON.stringify(before.map((p) => [p.name, p.azaanTime, p.jamaatTime])) ===
          JSON.stringify(after.map((p) => [p.name, p.azaanTime, p.jamaatTime])),
        'Failed bulk update must not modify any prayer times'
      );
    });
  } finally {
    if (adminCookie && snapshotPrayers) {
      await requestJson('/prayer-times', {
        method: 'PUT',
        cookie: adminCookie,
        body: { prayers: snapshotPrayers },
      });
    }
    if (adminCookie && imamId) {
      await requestJson(`/users/${imamId}/status`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { isActive: false },
      });
    }
    if (adminCookie && memberId) {
      await requestJson(`/users/${memberId}/status`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { isActive: false },
      });
    }
  }

  const failed = checks.filter((c) => !c.passed);
  console.log(`\nSummary: ${checks.length - failed.length}/${checks.length} passed`);
  process.exit(failed.length > 0 ? 1 : 0);
};

main().catch((error) => {
  console.error('Prayer smoke test runner crashed:', error.message);
  process.exit(1);
});
