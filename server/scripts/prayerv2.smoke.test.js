import 'dotenv/config';
import {
  PRAYER_MODES,
  ROLES,
} from '../src/config/constants.js';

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

const getSetCookieHeaders = (res) =>
  typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : res.headers.get('set-cookie')
      ? [res.headers.get('set-cookie')]
      : [];

const extractCookie = (res, name = 'masjid_token') => {
  for (const h of getSetCookieHeaders(res)) {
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
  return { status: res.status, data, cookie: extractCookie(res), headers: res.headers };
};

const main = async () => {
  console.log(`\nRunning Phase 11 Prayer v2 smoke tests against ${BASE_URL}\n`);
  const stamp = Date.now();

  let adminCookie = '';
  let imamCookie = '';
  let imamId = '';
  let memberCookie = '';
  let memberId = '';
  let snapshotSettings = null;
  let snapshotPrayers = null;
  const createdOverrideIds = [];

  try {
    const adminLogin = await reqJson('/auth/login', {
      method: 'POST',
      body: { email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD },
    });
    assert(adminLogin.status === 200, 'Admin login failed');
    adminCookie = adminLogin.cookie;

    // Create fresh IMAM + MEMBER users
    const imamReg = await reqJson('/auth/register', {
      method: 'POST',
      body: { name: 'PrayerV2 Imam', email: `pv2.imam.${stamp}@test.local`, password: 'Password123' },
    });
    assert(imamReg.status === 201, 'Imam reg failed');
    imamId = imamReg.data.data.user._id;
    imamCookie = imamReg.cookie;
    await reqJson(`/users/${imamId}/roles`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { roles: [ROLES.IMAM] },
    });

    const memReg = await reqJson('/auth/register', {
      method: 'POST',
      body: { name: 'PrayerV2 Member', email: `pv2.mem.${stamp}@test.local`, password: 'Password123' },
    });
    assert(memReg.status === 201, 'Member reg failed');
    memberId = memReg.data.data.user._id;
    memberCookie = memReg.cookie;

    // Snapshot original prayer settings & manual prayers
    const snapSet = await reqJson('/prayer-settings', { cookie: adminCookie });
    assert(snapSet.status === 200, 'Snapshot prayer-settings failed');
    snapshotSettings = snapSet.data.data;

    const snapPrayersRes = await reqJson('/prayer-times');
    snapshotPrayers = snapPrayersRes.data.data.prayers.map((p) => ({
      name: p.name,
      azaanTime: p.azaanTime,
      jamaatTime: p.jamaatTime,
      ...(p.name === 'JUMMAH' && p.khutbahTime ? { khutbahTime: p.khutbahTime } : {}),
    }));

    await runCheck('Public /prayer-times & /schedule enforce window bounds and scalar query params', async () => {
      const pub = await reqJson('/prayer-times');
      assert(pub.status === 200 && Array.isArray(pub.data.data.prayers), 'Public /prayer-times failed');
      assert(pub.data.data.mode !== undefined && pub.data.data.hijri !== undefined, 'Expected Phase 11 additive fields');

      const dayRes = await reqJson('/prayer-times/schedule');
      assert(dayRes.status === 200 && dayRes.data.data.prayers.length >= 5, 'Day schedule failed');

      const monthRes = await reqJson('/prayer-times/schedule/month');
      assert(monthRes.status === 200 && monthRes.data.data.days.length >= 28, 'Month schedule failed');

      const badWindow = await reqJson('/prayer-times/schedule?date=2090-01-01');
      assert(badWindow.status === 400, `Expected 400 for out-of-window date, got ${badWindow.status}`);

      const arrayQuery = await reqJson('/prayer-times/schedule/month?year[]=2026');
      assert(arrayQuery.status === 400, `Expected 400 for array query param, got ${arrayQuery.status}`);
    });

    await runCheck('Settings RBAC, validation, verification gate -> AUTO mode lock & invalidation', async () => {
      const g = await reqJson('/prayer-settings');
      const m = await reqJson('/prayer-settings', { cookie: memberCookie });
      const i = await reqJson('/prayer-settings', { cookie: imamCookie });
      assert(g.status === 401 && m.status === 403 && i.status === 200, 'Settings RBAC mismatch');

      const badOffset = await reqJson('/prayer-settings', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { azaanOffsets: { FAJR: -5 } },
      });
      assert(badOffset.status === 400, 'Negative azaan offset must be 400');

      // Reset verification by changing azaanOffset temporarily so verification invalidation is verified
      await reqJson('/prayer-settings', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { azaanOffsets: { FAJR: snapshotSettings.azaanOffsets.FAJR === 2 ? 3 : 2 } },
      });

      const autoDenied = await reqJson('/prayer-settings/mode', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { mode: PRAYER_MODES.AUTO },
      });
      assert(autoDenied.status === 409, `Expected 409 enabling AUTO without verification, got ${autoDenied.status}`);

      // Verify by Imam
      const ver = await reqJson('/prayer-settings/verify', {
        method: 'POST',
        cookie: imamCookie,
        body: { note: 'Smoke test Imam check' },
      });
      assert(ver.status === 200 && ver.data.data.verification.valid === true, 'Verification failed');

      // Enable AUTO
      const autoOk = await reqJson('/prayer-settings/mode', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { mode: PRAYER_MODES.AUTO },
      });
      assert(autoOk.status === 200 && autoOk.data.data.mode === PRAYER_MODES.AUTO, 'Expected AUTO mode success');

      // In AUTO, bulk PUT daily prayers blocked with 409, but JUMMAH PATCH works
      const bulkBlocked = await reqJson('/prayer-times', {
        method: 'PUT',
        cookie: adminCookie,
        body: { prayers: snapshotPrayers },
      });
      assert(bulkBlocked.status === 409, `Expected 409 in AUTO mode bulk PUT, got ${bulkBlocked.status}`);

      const jummahRes = await reqJson('/prayer-times/JUMMAH', {
        method: 'PATCH',
        cookie: imamCookie,
        body: { azaanTime: '13:05', khutbahTime: '13:20', jamaatTime: '13:35' },
      });
      assert(jummahRes.status === 200, `Expected JUMMAH PATCH 200 in AUTO mode, got ${jummahRes.status}`);

      // Rule 4: Jumu'ah before calculated Dhuhr (~12:28) -> 400
      const jummahEarly = await reqJson('/prayer-times/JUMMAH', {
        method: 'PATCH',
        cookie: imamCookie,
        body: { azaanTime: '11:30', khutbahTime: '11:45', jamaatTime: '12:00' },
      });
      assert(jummahEarly.status === 400, `Expected 400 for Jumu'ah before Dhuhr, got ${jummahEarly.status}`);

      // Changing latitude invalidates prior verification
      const latPatch = await reqJson('/prayer-settings', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { latitude: 21.35 },
      });
      assert(latPatch.status === 200 && latPatch.data.verificationInvalidated === true, 'Expected verificationInvalidated: true');
    });

    await runCheck('Overrides CRUD, overlap 409, Islamic Rule 1 400, notices & audit logs', async () => {
      const todayISO = (await reqJson('/prayer-times/schedule')).data.data.date;
      // Early FAJR azaan -> 400 (Rule 1)
      const earlyOv = await reqJson('/prayer-overrides', {
        method: 'POST',
        cookie: imamCookie,
        body: {
          prayer: 'FAJR',
          dateFrom: todayISO,
          dateTo: todayISO,
          azaanTime: '03:00',
          reason: 'Invalid early fajr',
        },
      });
      assert(earlyOv.status === 400, `Expected 400 for azaan earlier than calculated start, got ${earlyOv.status}`);

      // Valid ASR override on todayISO
      const validOv = await reqJson('/prayer-overrides', {
        method: 'POST',
        cookie: imamCookie,
        body: {
          prayer: 'ASR',
          dateFrom: todayISO,
          dateTo: todayISO,
          jamaatTime: '17:20',
          reason: 'Temporary Asr update',
        },
      });
      assert(validOv.status === 201, `Expected 201 creating override, got ${validOv.status}`);
      const ovId = validOv.data.data._id;
      createdOverrideIds.push(ovId);

      // Overlap -> 409
      const overlapOv = await reqJson('/prayer-overrides', {
        method: 'POST',
        cookie: imamCookie,
        body: {
          prayer: 'ASR',
          dateFrom: todayISO,
          dateTo: todayISO,
          jamaatTime: '17:25',
          reason: 'Overlapping entry',
        },
      });
      assert(overlapOv.status === 409, `Expected 409 overlap, got ${overlapOv.status}`);

      // Schedule reflects override & public notices include ASR jamaat_changed
      const sched = await reqJson(`/prayer-times/schedule?date=${todayISO}`);
      const asr = sched.data.data.prayers.find((p) => p.name === 'ASR');
      assert(asr.overridden === true && asr.jamaatTime === '17:20', 'Schedule must reflect ASR override');
      assert(sched.data.data.notices.some((n) => n.prayer === 'ASR'), 'Expected ASR jamaat_changed notice');

      // Patch & Delete
      const updOv = await reqJson(`/prayer-overrides/${ovId}`, {
        method: 'PATCH',
        cookie: imamCookie,
        body: { jamaatTime: '17:22', reason: 'Adjusted time' },
      });
      assert(updOv.status === 200 && updOv.data.data.jamaatTime === '17:22', 'Override patch failed');

      const delOv = await reqJson(`/prayer-overrides/${ovId}`, {
        method: 'DELETE',
        cookie: imamCookie,
      });
      assert(delOv.status === 200, 'Override delete failed');
      createdOverrideIds.pop();

      // Member trying to write settings -> 403 & audited as access.denied
      await reqJson('/prayer-settings', {
        method: 'PATCH',
        cookie: memberCookie,
        body: { hijriAdjustmentDays: 1 },
      });
      const logs = await reqJson('/audit-logs?limit=25', { cookie: adminCookie });
      const actions = new Set((logs.data.data || []).map((l) => l.action));
      assert(actions.has('prayers.settings_verified'), 'Missing prayers.settings_verified audit');
      assert(actions.has('prayers.mode_changed'), 'Missing prayers.mode_changed audit');
      assert(actions.has('prayers.override_created'), 'Missing prayers.override_created audit');
      assert(actions.has('access.denied'), 'Missing access.denied audit');
    });
  } finally {
    if (adminCookie) {
      for (const id of createdOverrideIds) {
        await reqJson(`/prayer-overrides/${id}`, { method: 'DELETE', cookie: adminCookie }).catch(() => {});
      }
      if (snapshotSettings) {
        await reqJson('/prayer-settings/mode', {
          method: 'PATCH',
          cookie: adminCookie,
          body: { mode: PRAYER_MODES.MANUAL },
        }).catch(() => {});
        await reqJson('/prayer-settings', {
          method: 'PATCH',
          cookie: adminCookie,
          body: {
            latitude: snapshotSettings.latitude,
            longitude: snapshotSettings.longitude,
            timezone: snapshotSettings.timezone,
            calcMethod: snapshotSettings.calcMethod,
            school: snapshotSettings.school,
            azaanOffsets: snapshotSettings.azaanOffsets,
            jamaatRules: snapshotSettings.jamaatRules,
            jummahExtraSessions: snapshotSettings.jummahExtraSessions,
            ramadan: snapshotSettings.ramadan,
            forbiddenWindows: snapshotSettings.forbiddenWindows,
            hijriAdjustmentDays: snapshotSettings.hijriAdjustmentDays,
          },
        }).catch(() => {});
        if (snapshotSettings.verification?.valid) {
          await reqJson('/prayer-settings/verify', {
            method: 'POST',
            cookie: adminCookie,
            body: { note: snapshotSettings.verification.note || '' },
          }).catch(() => {});
        }
        if (snapshotSettings.mode === PRAYER_MODES.AUTO) {
          await reqJson('/prayer-settings/mode', {
            method: 'PATCH',
            cookie: adminCookie,
            body: { mode: PRAYER_MODES.AUTO },
          }).catch(() => {});
        }
      }
      if (snapshotPrayers) {
        await reqJson('/prayer-times', {
          method: 'PUT',
          cookie: adminCookie,
          body: { prayers: snapshotPrayers },
        }).catch(() => {});
      }
      if (imamId) {
        await reqJson(`/users/${imamId}/status`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { isActive: false },
        }).catch(() => {});
      }
      if (memberId) {
        await reqJson(`/users/${memberId}/status`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { isActive: false },
        }).catch(() => {});
      }
    }
  }

  const failed = checks.filter((c) => !c.passed);
  console.log(`\nPrayer v2 Summary: ${checks.length - failed.length}/${checks.length} passed`);
  process.exit(failed.length > 0 ? 1 : 0);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
