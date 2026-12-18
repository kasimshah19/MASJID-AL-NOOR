import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB, { closeDB } from '../src/config/db.js';
import { ROLES } from '../src/config/constants.js';
import Announcement from '../src/models/Announcement.js';
import AuditLog from '../src/models/AuditLog.js';

const BASE_URL = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);
const SEED_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL;
const SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;

const checks = [];
const createdUserIds = [];
const createdAnnouncementIds = [];
const testEmails = [];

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

const extractCookie = (res) => {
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

const requestJson = async (path, { method = 'GET', cookie = '', body } = {}) => {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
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
  console.log(`\nRunning Phase 10 Audit Log tests against ${BASE_URL}\n`);
  if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required');
  }

  let adminCookie = '';
  let originalPrayer = null;
  let originalTagline = null;

  try {
    const adminLogin = await requestJson('/auth/login', {
      method: 'POST',
      body: { email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD },
    });
    assert(adminLogin.status === 200, 'Admin login failed');
    adminCookie = adminLogin.cookie;

    // Snapshot prayer + settings to restore cleanly
    const [prayersSnap, settingsSnap] = await Promise.all([
      requestJson('/prayer-times'),
      requestJson('/settings'),
    ]);
    originalPrayer = prayersSnap.data.data.prayers.find((p) => p.name === 'ISHA');
    originalTagline = settingsSnap.data.data.tagline || 'House of Light';

    const stamp = Date.now();
    const memberEmail = `audit.member.${stamp}@test.local`;
    const auditorEmail = `audit.auditor.${stamp}@test.local`;
    const failedEmail = `audit.failprobe.${stamp}@test.local`;
    testEmails.push(memberEmail, auditorEmail, failedEmail, SEED_ADMIN_EMAIL);

    // 1. Register + profile update + password change + failed login + logout + role/status changes
    const regMember = await requestJson('/auth/register', {
      method: 'POST',
      body: { name: 'Audit Member', email: memberEmail, password: 'Password123!' },
    });
    assert(regMember.status === 201, 'Member register failed');
    const memberId = regMember.data.data.user._id;
    let memberCookie = regMember.cookie;
    createdUserIds.push(memberId);

    const regAuditor = await requestJson('/auth/register', {
      method: 'POST',
      body: { name: 'Audit Auditor', email: auditorEmail, password: 'Password123!' },
    });
    assert(regAuditor.status === 201, 'Auditor register failed');
    const auditorId = regAuditor.data.data.user._id;
    const auditorCookie = regAuditor.cookie;
    createdUserIds.push(auditorId);

    await requestJson(`/users/${auditorId}/roles`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { roles: [ROLES.AUDITOR] },
    });

    await requestJson('/profile', {
      method: 'PATCH',
      cookie: memberCookie,
      body: { name: 'Audit Member Updated' },
    });

    const pwdRes = await requestJson('/profile/password', {
      method: 'PATCH',
      cookie: memberCookie,
      body: { currentPassword: 'Password123!', newPassword: 'Password456!' },
    });
    assert(pwdRes.status === 200, 'Password change expected 200');
    memberCookie = pwdRes.cookie || memberCookie;

    // Trigger 403 access.denied for member hitting /users
    const deniedRes = await requestJson('/users', { cookie: memberCookie });
    assert(deniedRes.status === 403, 'Expected 403 access denied on /users');

    // Failed login (must store NO email)
    const badLogin = await requestJson('/auth/login', {
      method: 'POST',
      body: { email: failedEmail, password: 'WrongPassword1!' },
    });
    assert(badLogin.status === 401, 'Expected 401 on wrong password');

    // Logout
    await requestJson('/auth/logout', { method: 'POST', cookie: memberCookie });

    // Role & status update
    await requestJson(`/users/${memberId}/roles`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { roles: [ROLES.COMMITTEE] },
    });
    await requestJson(`/users/${memberId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { isActive: false },
    });

    // Prayer update + Announcement create/update/delete/restore + Settings update
    if (originalPrayer) {
      await requestJson('/prayer-times/ISHA', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { azaanTime: '20:01', jamaatTime: '20:31' },
      });
    }

    const annCreate = await requestJson('/announcements', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        title: `Audit Smoke Announcement ${stamp}`,
        content: 'Created during audit smoke suite to trace lifecycle audit logs.',
        category: 'NOTICE',
      },
    });
    assert(annCreate.status === 201, 'Announcement create failed');
    const annId = annCreate.data.data._id;
    createdAnnouncementIds.push(annId);

    await requestJson(`/announcements/${annId}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { title: `Audit Smoke Edited ${stamp}` },
    });
    await requestJson(`/announcements/${annId}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    await requestJson(`/announcements/${annId}/restore`, {
      method: 'POST',
      cookie: adminCookie,
    });

    await requestJson('/settings', {
      method: 'PATCH',
      cookie: adminCookie,
      body: { tagline: `Audit Tagline ${stamp}` },
    });

    await runCheck('Every security/domain action creates expected AuditLog entries with zero PII or secrets', async () => {
      const logsRes = await requestJson('/audit-logs?limit=50', { cookie: adminCookie });
      assert(logsRes.status === 200, `Expected 200 from GET /audit-logs, got ${logsRes.status}`);
      const entries = logsRes.data.data || [];
      const seenActions = new Set(entries.map((e) => e.action));

      for (const expectedAction of [
        'auth.register',
        'auth.login',
        'auth.login_failed',
        'auth.logout',
        'auth.password_changed',
        'profile.updated',
        'users.roles_changed',
        'users.status_changed',
        'prayers.updated',
        'announcements.created',
        'announcements.updated',
        'announcements.deleted',
        'announcements.restored',
        'settings.updated',
        'access.denied',
      ]) {
        assert(seenActions.has(expectedAction), `Missing audit action: ${expectedAction}`);
      }

      const failedEntry = entries.find((e) => e.action === 'auth.login_failed');
      assert(failedEntry && failedEntry.outcome === 'failure', 'Expected outcome failure on login_failed');

      const deniedEntry = entries.find((e) => e.action === 'access.denied');
      assert(deniedEntry && deniedEntry.outcome === 'denied', 'Expected outcome denied on access.denied');

      const collectMetadataKeys = (obj, acc = []) => {
        if (!obj || typeof obj !== 'object') return acc;
        if (Array.isArray(obj)) {
          obj.forEach((v) => collectMetadataKeys(v, acc));
          return acc;
        }
        for (const [k, v] of Object.entries(obj)) {
          acc.push(k);
          collectMetadataKeys(v, acc);
        }
        return acc;
      };

      for (const entry of entries) {
        const metaKeys = collectMetadataKeys(entry.metadata);
        for (const mk of metaKeys) {
          assert(
            !/pass|token|secret|cookie|authorization|email|phone|hash/i.test(mk),
            `Audit metadata leaked forbidden key "${mk}"`
          );
        }
      }

      const serialized = JSON.stringify(entries);
      for (const forbidden of [
        '"password"',
        '"temporaryPassword"',
        '"masjid_token"',
        'Password123!',
        'Password456!',
        'WrongPassword1!',
        '$2a$',
        '$2b$',
        'masjid_token=',
        SEED_ADMIN_PASSWORD,
        ...testEmails,
      ]) {
        assert(
          !serialized.includes(forbidden),
          `Audit logs leaked forbidden string "${forbidden}"`
        );
      }
    });

    await runCheck('GET /audit-logs filtering, validation, pagination, and role guards work strictly', async () => {
      const guest = await requestJson('/audit-logs');
      assert(guest.status === 401, `Guest expected 401, got ${guest.status}`);

      const auditorRes = await requestJson('/audit-logs?action=access.denied&outcome=denied', {
        cookie: auditorCookie,
      });
      assert(auditorRes.status === 200, `Auditor expected 200, got ${auditorRes.status}`);
      assert(
        typeof auditorRes.data.pagination?.total === 'number',
        'Expected pagination total'
      );
      for (const item of auditorRes.data.data || []) {
        assert(item.action === 'access.denied', 'Action filter mismatch');
        assert(item.outcome === 'denied', 'Outcome filter mismatch');
      }

      const badRange = await requestJson(
        '/audit-logs?from=2026-12-10T00:00:00Z&to=2026-12-01T00:00:00Z',
        { cookie: adminCookie }
      );
      assert(badRange.status === 400, `Invalid date range expected 400, got ${badRange.status}`);

      const badLimit = await requestJson('/audit-logs?limit=999', { cookie: adminCookie });
      assert(badLimit.status === 400, `limit=999 expected 400, got ${badLimit.status}`);
    });

    await runCheck('AuditLog API and Mongoose model are strictly immutable', async () => {
      const logsRes = await requestJson('/audit-logs?limit=1', { cookie: adminCookie });
      const firstId = logsRes.data.data?.[0]?._id;
      assert(firstId, 'Need an audit entry ID for immutability check');

      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        const res = await requestJson(`/audit-logs/${firstId}`, {
          method,
          cookie: adminCookie,
          body: method === 'DELETE' ? undefined : { outcome: 'success' },
        });
        assert(
          res.status === 404 || res.status === 405,
          `Expected 404/405 for ${method} /audit-logs/:id, got ${res.status}`
        );
      }

      await connectDB();
      let updateBlocked = false;
      try {
        await AuditLog.updateOne({ _id: firstId }, { $set: { outcome: 'failure' } });
      } catch {
        updateBlocked = true;
      }
      assert(updateBlocked, 'Direct AuditLog.updateOne should throw');

      let deleteBlocked = false;
      try {
        await AuditLog.deleteOne({ _id: firstId });
      } catch {
        deleteBlocked = true;
      }
      assert(deleteBlocked, 'Direct AuditLog.deleteOne should throw');
      await closeDB();
    });
  } finally {
    if (adminCookie && originalPrayer) {
      await requestJson('/prayer-times/ISHA', {
        method: 'PATCH',
        cookie: adminCookie,
        body: {
          azaanTime: originalPrayer.azaanTime,
          jamaatTime: originalPrayer.jamaatTime,
        },
      }).catch(() => {});
    }
    if (adminCookie && originalTagline) {
      await requestJson('/settings', {
        method: 'PATCH',
        cookie: adminCookie,
        body: { tagline: originalTagline },
      }).catch(() => {});
    }
    if (createdAnnouncementIds.length > 0) {
      await connectDB();
      const objIds = createdAnnouncementIds.map((id) => new mongoose.Types.ObjectId(id));
      await Announcement.hardDeleteByIds(objIds);
      await closeDB();
    }
    if (adminCookie && createdUserIds.length > 0) {
      for (const uid of createdUserIds) {
        await requestJson(`/users/${uid}/status`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { isActive: false },
        }).catch(() => {});
      }
    }
  }

  const failed = checks.filter((c) => !c.passed);
  console.log(`\nAudit Summary: ${checks.length - failed.length}/${checks.length} passed`);
  if (failed.length > 0) process.exit(1);
};

main().catch((err) => {
  console.error('audit.smoke.test crashed:', err);
  process.exit(1);
});
