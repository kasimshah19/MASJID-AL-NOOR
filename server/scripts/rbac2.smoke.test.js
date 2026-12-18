import 'dotenv/config';
import mongoose from 'mongoose';
import { ROLES } from '../src/config/constants.js';
import { PERMISSIONS } from '../src/config/permissions.js';
import { SYSTEM_ROLE_MAP } from '../src/config/rbac.catalog.js';
import { getPermissionsForRoles } from '../src/lib/access.js';
import connectDB, { closeDB } from '../src/config/db.js';
import Announcement from '../src/models/Announcement.js';

const BASE_URL = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);
const SEED_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL;
const SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;

const checks = [];
const createdUserIds = [];
const createdAnnouncementIds = [];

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

const sameSet = (a = [], b = []) => {
  const sA = new Set(a);
  const sB = new Set(b);
  if (sA.size !== sB.size) return false;
  for (const x of sA) if (!sB.has(x)) return false;
  return true;
};

const main = async () => {
  console.log(`\nRunning Phase 10 RBAC v2 tests against ${BASE_URL}\n`);
  if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required');
  }

  let adminCookie = '';
  let adminId = '';

  try {
    const adminLogin = await requestJson('/auth/login', {
      method: 'POST',
      body: { email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD },
    });
    assert(adminLogin.status === 200, 'Admin login failed');
    adminCookie = adminLogin.cookie;
    adminId = adminLogin.data.data.user._id;

    const stamp = Date.now();
    const createAccount = async (label) => {
      const email = `rbac2.${label}.${stamp}@test.local`;
      const res = await requestJson('/auth/register', {
        method: 'POST',
        body: { name: `RBAC2 ${label}`, email, password: 'Password123!' },
      });
      assert(res.status === 201, `Failed registering ${label}: ${res.status}`);
      const id = res.data.data.user._id;
      createdUserIds.push(id);
      return { id, email, cookie: res.cookie };
    };

    const userX = await createAccount('userx');
    const userY = await createAccount('usery');
    const imamA = await createAccount('imama');
    const imamB = await createAccount('imamb');
    const committeeUser = await createAccount('committee');

    await runCheck('GET /roles lists all 9 system roles for ADMIN and blocks guest/MEMBER (401/403)', async () => {
      const guest = await requestJson('/roles');
      assert(guest.status === 401, `Guest expected 401, got ${guest.status}`);

      const member = await requestJson('/roles', { cookie: userX.cookie });
      assert(member.status === 403, `Member expected 403, got ${member.status}`);

      const adminRoles = await requestJson('/roles', { cookie: adminCookie });
      assert(adminRoles.status === 200, `Admin expected 200, got ${adminRoles.status}`);
      assert(adminRoles.data.data.length === 9, `Expected 9 roles, got ${adminRoles.data.data.length}`);

      const syncFirst = await requestJson('/dev/rbac/sync', { method: 'POST', cookie: adminCookie });
      assert(syncFirst.status === 200, 'Expected 200 on first dev sync');
      const syncSecond = await requestJson('/dev/rbac/sync', { method: 'POST', cookie: adminCookie });
      assert(syncSecond.status === 200, 'Expected 200 on second dev sync');
      assert(
        syncSecond.data.data.created === 0 && syncSecond.data.data.updated === 0,
        'Second rbac sync must be idempotent (0 created, 0 updated)'
      );
    });

    await runCheck('Multi-role [IMAM, AUDITOR] grants union permissions immediately with existing cookie', async () => {
      const putRes = await requestJson(`/users/${userX.id}/roles`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { roles: [ROLES.IMAM, ROLES.AUDITOR] },
      });
      assert(putRes.status === 200, `PUT roles expected 200, got ${putRes.status}`);

      const meRes = await requestJson('/auth/me', { cookie: userX.cookie });
      assert(meRes.status === 200, 'Expected /auth/me 200');
      const roles = meRes.data.data.user.roles;
      assert(
        sameSet(roles, [ROLES.IMAM, ROLES.AUDITOR, ROLES.MEMBER]),
        `Expected IMAM+AUDITOR+MEMBER, got ${JSON.stringify(roles)}`
      );
      assert(
        sameSet(
          meRes.data.data.permissions,
          getPermissionsForRoles([ROLES.IMAM, ROLES.AUDITOR, ROLES.MEMBER], SYSTEM_ROLE_MAP)
        ),
        'Permission union mismatch'
      );

      // Same cookie immediately allows both prayer update and audit logs read, but blocks users list
      const prayerProbe = await requestJson('/prayer-times/FAJR', {
        method: 'PATCH',
        cookie: userX.cookie,
        body: { azaanTime: '06:00', jamaatTime: '05:00' },
      });
      assert(prayerProbe.status === 400, `Expected 400 validation (authorized), got ${prayerProbe.status}`);

      const auditProbe = await requestJson('/audit-logs', { cookie: userX.cookie });
      assert(auditProbe.status === 200, `Expected 200 for audit logs, got ${auditProbe.status}`);

      const usersProbe = await requestJson('/users', { cookie: userX.cookie });
      assert(usersProbe.status === 403, `Expected 403 for users list, got ${usersProbe.status}`);
    });

    await runCheck('PUT /users/:id/roles enforces MEMBER base role, strict validation, self-guard, and no-op 200', async () => {
      // Empty array still yields [MEMBER]
      const emptyRes = await requestJson(`/users/${userY.id}/roles`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { roles: [] },
      });
      assert(emptyRes.status === 200, `Empty roles expected 200, got ${emptyRes.status}`);
      assert(sameSet(emptyRes.data.data.user.roles, [ROLES.MEMBER]), 'Empty roles must preserve MEMBER');

      // Omitting MEMBER still includes it
      const auditorRes = await requestJson(`/users/${userY.id}/roles`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { roles: [ROLES.AUDITOR] },
      });
      assert(auditorRes.status === 200, 'Assign AUDITOR expected 200');
      assert(
        sameSet(auditorRes.data.data.user.roles, [ROLES.AUDITOR, ROLES.MEMBER]),
        'MEMBER must always be appended'
      );

      // No-op returns 200 cleanly
      const noopRes = await requestJson(`/users/${userY.id}/roles`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { roles: [ROLES.AUDITOR, ROLES.MEMBER] },
      });
      assert(noopRes.status === 200, 'No-op PUT roles expected 200');

      // Unknown role -> 400
      const unknownRes = await requestJson(`/users/${userY.id}/roles`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { roles: ['UNKNOWN_XYZ'] },
      });
      assert(unknownRes.status === 400, `Unknown role expected 400, got ${unknownRes.status}`);

      // Extra field -> 400
      const extraRes = await requestJson(`/users/${userY.id}/roles`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { roles: [ROLES.MEMBER], extra: true },
      });
      assert(extraRes.status === 400, `Unknown body field expected 400, got ${extraRes.status}`);

      // Self role change -> 400
      const selfRes = await requestJson(`/users/${adminId}/roles`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { roles: [ROLES.MEMBER] },
      });
      assert(selfRes.status === 400, `Self role change expected 400, got ${selfRes.status}`);
    });

    await runCheck('Legacy PATCH /users/:id/role replaces privileged roles and preserves MEMBER; register rejects extra fields', async () => {
      const legacyPatch = await requestJson(`/users/${userX.id}/role`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { role: ROLES.IMAM },
      });
      assert(legacyPatch.status === 200, `Legacy PATCH /role expected 200, got ${legacyPatch.status}`);
      assert(
        sameSet(legacyPatch.data.data.user.roles, [ROLES.IMAM, ROLES.MEMBER]),
        'Legacy PATCH /role must replace privileged roles cleanly'
      );

      const badReg = await requestJson('/auth/register', {
        method: 'POST',
        body: {
          name: 'Sneaky',
          email: `rbac2.sneaky.${stamp}@test.local`,
          password: 'Password123!',
          roles: [ROLES.ADMIN],
        },
      });
      assert(badReg.status === 400, `Register with roles[] expected 400, got ${badReg.status}`);
    });

    await runCheck('AUDITOR accesses /audit-logs (200) and is blocked on /users & prayers; IMAM gets 403 on /audit-logs', async () => {
      const auditorAudit = await requestJson('/audit-logs', { cookie: userY.cookie });
      assert(auditorAudit.status === 200, `Auditor expected 200 on audit-logs, got ${auditorAudit.status}`);

      const auditorUsers = await requestJson('/users', { cookie: userY.cookie });
      assert(auditorUsers.status === 403, `Auditor expected 403 on /users, got ${auditorUsers.status}`);

      const auditorPrayer = await requestJson('/prayer-times/FAJR', {
        method: 'PATCH',
        cookie: userY.cookie,
        body: { azaanTime: '05:00', jamaatTime: '05:30' },
      });
      assert(auditorPrayer.status === 403, `Auditor expected 403 on prayer update, got ${auditorPrayer.status}`);

      await requestJson(`/users/${imamA.id}/roles`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { roles: [ROLES.IMAM] },
      });
      const imamAudit = await requestJson('/audit-logs', { cookie: imamA.cookie });
      assert(imamAudit.status === 403, `Imam expected 403 on audit-logs, got ${imamAudit.status}`);
    });

    await runCheck('Shared canAccess policy enforces ownership across IMAM, COMMITTEE, and ADMIN', async () => {
      await Promise.all([
        requestJson(`/users/${imamB.id}/roles`, {
          method: 'PUT',
          cookie: adminCookie,
          body: { roles: [ROLES.IMAM] },
        }),
        requestJson(`/users/${committeeUser.id}/roles`, {
          method: 'PUT',
          cookie: adminCookie,
          body: { roles: [ROLES.COMMITTEE] },
        }),
      ]);

      const cImamB = await requestJson('/announcements', {
        method: 'POST',
        cookie: imamB.cookie,
        body: {
          title: `RBAC2 Imam B Post ${stamp}`,
          content: 'Announcement authored by Imam B for shared canAccess ownership checks.',
          category: 'NOTICE',
        },
      });
      assert(cImamB.status === 201, 'Imam B create failed');
      createdAnnouncementIds.push(cImamB.data.data._id);

      const cCommittee = await requestJson('/announcements', {
        method: 'POST',
        cookie: committeeUser.cookie,
        body: {
          title: `RBAC2 Committee Post ${stamp}`,
          content: 'Announcement authored by Committee member for own edit verification.',
          category: 'UPDATE',
        },
      });
      assert(cCommittee.status === 201, 'Committee create expected 201');
      createdAnnouncementIds.push(cCommittee.data.data._id);

      const ownEdit = await requestJson(`/announcements/${cCommittee.data.data._id}`, {
        method: 'PATCH',
        cookie: committeeUser.cookie,
        body: { title: `RBAC2 Committee Edited ${stamp}` },
      });
      assert(ownEdit.status === 200, `Committee own edit expected 200, got ${ownEdit.status}`);

      const crossEdit = await requestJson(`/announcements/${cImamB.data.data._id}`, {
        method: 'PATCH',
        cookie: committeeUser.cookie,
        body: { title: 'Blocked Cross Edit Attempt' },
      });
      assert(crossEdit.status === 403, `Committee editing Imam post expected 403, got ${crossEdit.status}`);

      const imamCrossEdit = await requestJson(`/announcements/${cImamB.data.data._id}`, {
        method: 'PATCH',
        cookie: imamA.cookie,
        body: { title: 'Blocked Imam A Cross Edit' },
      });
      assert(imamCrossEdit.status === 403, `Imam A editing Imam B post expected 403, got ${imamCrossEdit.status}`);

      const adminAnyEdit = await requestJson(`/announcements/${cImamB.data.data._id}`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { isPinned: true },
      });
      assert(adminAnyEdit.status === 200, `Admin editing any post expected 200, got ${adminAnyEdit.status}`);
    });
  } finally {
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
  console.log(`\nRBAC2 Summary: ${checks.length - failed.length}/${checks.length} passed`);
  if (failed.length > 0) process.exit(1);
};

main().catch((err) => {
  console.error('rbac2.smoke.test crashed:', err);
  process.exit(1);
});
