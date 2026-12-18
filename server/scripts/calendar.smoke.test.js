import 'dotenv/config';
import { ROLES, SPECIAL_TIMING_STATUSES, SPECIAL_TIMING_TYPES } from '../src/config/constants.js';
import { addDaysISO, findComputedMonthStart } from '../src/lib/hijri.js';

const BASE_URL = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);
const SEED_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL;
const SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;

const checks = [];
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const runCheck = async (name, fn) => {
  try {
    await fn();
    checks.push({ name, passed: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    checks.push({ name, passed: false, error: err.message });
    console.error(`FAIL: ${name} -> ${err.message}`);
  }
};

const extractCookie = (res, name = 'masjid_token') => {
  const list =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie')]
        : [];
  for (const h of list) {
    const first = h.split(';')[0]?.trim();
    if (first?.startsWith(`${name}=`)) return first;
  }
  return '';
};

const reqJson = async (path, { method = 'GET', body, cookie } = {}) => {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data, cookie: extractCookie(res) };
};

const main = async () => {
  console.log(`\nRunning Phase 11 Calendar, Ramadan & Eid smoke tests against ${BASE_URL}\n`);
  const stamp = Date.now();
  let adminCookie = '';
  let imamCookie = '';
  let imamId = '';
  let memberCookie = '';
  let memberId = '';
  let auditorCookie = '';
  let auditorId = '';

  const testHijriYear = 1448;
  const createdConfirmations = [];
  const createdSpecials = [];

  try {
    const adminLogin = await reqJson('/auth/login', {
      method: 'POST',
      body: { email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD },
    });
    assert(adminLogin.status === 200, 'Admin login failed');
    adminCookie = adminLogin.cookie;

    for (const spec of [
      { key: 'imam', role: ROLES.IMAM },
      { key: 'member', role: null },
      { key: 'auditor', role: ROLES.AUDITOR },
    ]) {
      const reg = await reqJson('/auth/register', {
        method: 'POST',
        body: {
          name: `Cal ${spec.key}`,
          email: `cal.${spec.key}.${stamp}@test.local`,
          password: 'Password123',
        },
      });
      assert(reg.status === 201, `Reg failed for ${spec.key}`);
      const id = reg.data.data.user._id;
      if (spec.role) {
        await reqJson(`/users/${id}/roles`, {
          method: 'PUT',
          cookie: adminCookie,
          body: { roles: [spec.role] },
        });
      }
      if (spec.key === 'imam') {
        imamId = id;
        imamCookie = reg.cookie;
      } else if (spec.key === 'member') {
        memberId = id;
        memberCookie = reg.cookie;
      } else {
        auditorId = id;
        auditorCookie = reg.cookie;
      }
    }

    const expectedRamadanStart = findComputedMonthStart(testHijriYear, 9);
    const confirmedRamadanStart = addDaysISO(expectedRamadanStart, 1);
    const confirmedShawwalStart = addDaysISO(confirmedRamadanStart, 29);

    await runCheck('Confirmations RBAC & validation (+/-3 days and 29/30 month length consistency)', async () => {
      const g = await reqJson('/calendar/confirmations');
      const m = await reqJson('/calendar/confirmations', { cookie: memberCookie });
      const a = await reqJson('/calendar/confirmations', { cookie: auditorCookie });
      const i = await reqJson('/calendar/confirmations', { cookie: imamCookie });
      assert(g.status === 401 && m.status === 403 && a.status === 403 && i.status === 200, 'Confirmations RBAC mismatch');

      // Drift > 3 days -> 400
      const driftRes = await reqJson(`/calendar/confirmations/${testHijriYear}/9`, {
        method: 'PUT',
        cookie: imamCookie,
        body: {
          startsOn: addDaysISO(expectedRamadanStart, 6),
          source: 'Test Committee',
        },
      });
      assert(driftRes.status === 400, `Expected 400 for >3 day drift, got ${driftRes.status}`);

      // Confirm Ramadan 1448
      const ramPut = await reqJson(`/calendar/confirmations/${testHijriYear}/9`, {
        method: 'PUT',
        cookie: imamCookie,
        body: {
          startsOn: confirmedRamadanStart,
          source: 'Local Ruet-e-Hilal',
        },
      });
      assert(ramPut.status === 200, `Ramadan confirm failed: ${ramPut.status}`);
      createdConfirmations.push({ y: testHijriYear, m: 9 });

      const ramApi = await reqJson(`/ramadan?hijriYear=${testHijriYear}`);
      assert(ramApi.data.data.status === 'CONFIRMED', 'Ramadan status should be CONFIRMED');
      assert(ramApi.data.data.startDate === confirmedRamadanStart, 'Ramadan startDate should reflect confirmation');

      // Implied length != 29 or 30 -> 400
      const badLen = await reqJson(`/calendar/confirmations/${testHijriYear}/10`, {
        method: 'PUT',
        cookie: adminCookie,
        body: {
          startsOn: addDaysISO(expectedRamadanStart, 28), // gap from Ramadan+1 = 27 days
          source: 'Committee',
        },
      });
      assert(badLen.status === 400, `Expected 400 for 27-day month gap, got ${badLen.status}`);

      // Valid Shawwal fixes Ramadan length to 29 or 30
      const shwPut = await reqJson(`/calendar/confirmations/${testHijriYear}/10`, {
        method: 'PUT',
        cookie: adminCookie,
        body: {
          startsOn: confirmedShawwalStart,
          source: 'Local Ruet-e-Hilal',
        },
      });
      assert(shwPut.status === 200, 'Shawwal confirmation failed');
      createdConfirmations.push({ y: testHijriYear, m: 10 });

      const ramFixed = await reqJson(`/ramadan?hijriYear=${testHijriYear}`);
      assert(ramFixed.data.data.lengthConfirmed === true, 'Expected lengthConfirmed: true');
      assert(ramFixed.data.data.length === 29 || ramFixed.data.data.length === 30, 'Expected 29 or 30 days');
    });

    await runCheck('Special timings DRAFT hidden publicly, PUBLISHED visible, Rule 5 bounds enforced, Delete reverts', async () => {
      // Eid before sunrise+15m -> 400
      const tooEarly = await reqJson(`/special-timings/${SPECIAL_TIMING_TYPES.EID_FITR}/${testHijriYear}`, {
        method: 'PUT',
        cookie: imamCookie,
        body: {
          status: SPECIAL_TIMING_STATUSES.DRAFT,
          sessions: [{ label: 'Early', time: '05:45', venue: 'Hall' }],
        },
      });
      assert(tooEarly.status === 400, `Expected 400 before sunrise+15, got ${tooEarly.status}`);

      // Eid after Dhuhr -> 400
      const tooLate = await reqJson(`/special-timings/${SPECIAL_TIMING_TYPES.EID_FITR}/${testHijriYear}`, {
        method: 'PUT',
        cookie: imamCookie,
        body: {
          status: SPECIAL_TIMING_STATUSES.DRAFT,
          sessions: [{ label: 'Late', time: '14:00', venue: 'Hall' }],
        },
      });
      assert(tooLate.status === 400, `Expected 400 after Dhuhr, got ${tooLate.status}`);

      // Save as DRAFT (hidden publicly)
      const draftRes = await reqJson(`/special-timings/${SPECIAL_TIMING_TYPES.EID_FITR}/${testHijriYear}`, {
        method: 'PUT',
        cookie: imamCookie,
        body: {
          status: SPECIAL_TIMING_STATUSES.DRAFT,
          sessions: [{ label: '1st Eid Jamaat', time: '07:45', venue: 'Eidgah' }],
        },
      });
      assert(draftRes.status === 200, 'Expected 200 saving DRAFT');
      createdSpecials.push({ type: SPECIAL_TIMING_TYPES.EID_FITR, y: testHijriYear });

      const pubWhileDraft = await reqJson('/special-timings');
      assert(
        !(pubWhileDraft.data.data || []).some(
          (i) => i.type === SPECIAL_TIMING_TYPES.EID_FITR && i.hijriYear === testHijriYear
        ),
        'DRAFT Eid must not be visible publicly'
      );

      // Publish -> visible publicly with CONFIRMED date (Shawwal confirmed above)
      const pubRes = await reqJson(`/special-timings/${SPECIAL_TIMING_TYPES.EID_FITR}/${testHijriYear}`, {
        method: 'PUT',
        cookie: imamCookie,
        body: {
          status: SPECIAL_TIMING_STATUSES.PUBLISHED,
          sessions: [{ label: '1st Eid Jamaat', time: '07:45', venue: 'Eidgah' }],
        },
      });
      assert(pubRes.status === 200 && pubRes.data.data.date === confirmedShawwalStart, 'Eid date must derive from Shawwal start');

      const pubNow = await reqJson('/special-timings');
      assert(
        (pubNow.data.data || []).some(
          (i) => i.type === SPECIAL_TIMING_TYPES.EID_FITR && i.dateStatus === 'CONFIRMED'
        ),
        'Published Eid should be visible with CONFIRMED status'
      );

      // Delete Shawwal confirmation -> reverts Eid dateStatus back to EXPECTED
      await reqJson(`/calendar/confirmations/${testHijriYear}/10`, {
        method: 'DELETE',
        cookie: adminCookie,
      });
      const idx = createdConfirmations.findIndex((c) => c.m === 10);
      if (idx !== -1) createdConfirmations.splice(idx, 1);

      const pubExpected = await reqJson('/special-timings');
      const matched = (pubExpected.data.data || []).find(
        (i) => i.type === SPECIAL_TIMING_TYPES.EID_FITR && i.hijriYear === testHijriYear
      );
      assert(matched && matched.dateStatus === 'EXPECTED', 'Deleting confirmation must revert Eid to EXPECTED');
    });
  } finally {
    if (adminCookie) {
      for (const s of createdSpecials) {
        await reqJson(`/special-timings/${s.type}/${s.y}`, {
          method: 'DELETE',
          cookie: adminCookie,
        }).catch(() => {});
      }
      for (const c of createdConfirmations) {
        await reqJson(`/calendar/confirmations/${c.y}/${c.m}`, {
          method: 'DELETE',
          cookie: adminCookie,
        }).catch(() => {});
      }
      for (const id of [imamId, memberId, auditorId].filter(Boolean)) {
        await reqJson(`/users/${id}/status`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { isActive: false },
        }).catch(() => {});
      }
    }
  }

  const failed = checks.filter((c) => !c.passed);
  console.log(`\nCalendar & Eid Summary: ${checks.length - failed.length}/${checks.length} passed`);
  process.exit(failed.length > 0 ? 1 : 0);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
