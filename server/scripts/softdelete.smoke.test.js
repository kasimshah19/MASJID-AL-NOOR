import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB, { closeDB } from '../src/config/db.js';
import { ROLES } from '../src/config/constants.js';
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

const main = async () => {
  console.log(`\nRunning Phase 10 Soft Delete tests against ${BASE_URL}\n`);
  if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required');
  }

  let adminCookie = '';
  const stamp = Date.now();

  try {
    const adminLogin = await requestJson('/auth/login', {
      method: 'POST',
      body: { email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD },
    });
    assert(adminLogin.status === 200, 'Admin login failed');
    adminCookie = adminLogin.cookie;

    const regMember = await requestJson('/auth/register', {
      method: 'POST',
      body: {
        name: 'SoftDelete Member',
        email: `sd.member.${stamp}@test.local`,
        password: 'Password123!',
      },
    });
    const regImam = await requestJson('/auth/register', {
      method: 'POST',
      body: {
        name: 'SoftDelete Imam',
        email: `sd.imam.${stamp}@test.local`,
        password: 'Password123!',
      },
    });
    createdUserIds.push(regMember.data.data.user._id, regImam.data.data.user._id);

    await requestJson(`/users/${regImam.data.data.user._id}/roles`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { roles: [ROLES.IMAM] },
    });

    const uniqueTitle = `SoftDelete Unique ${stamp}`;
    const createRes = await requestJson('/announcements', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        title: uniqueTitle,
        content: 'Temporary announcement testing soft delete, trash listing, and restoration.',
        category: 'NOTICE',
      },
    });
    assert(createRes.status === 201, 'Announcement create failed');
    const created = createRes.data.data;
    const annId = created._id;
    createdAnnouncementIds.push(annId);

    await connectDB();
    const aggregateBefore = await Announcement.aggregate([{ $count: 'total' }]);
    const countBefore = aggregateBefore[0]?.total || 0;

    await runCheck('Soft delete hides announcement from public list, search, detail (404), and aggregate counts', async () => {
      const del1 = await requestJson(`/announcements/${annId}`, {
        method: 'DELETE',
        cookie: adminCookie,
      });
      assert(del1.status === 200, `First delete expected 200, got ${del1.status}`);

      const del2 = await requestJson(`/announcements/${annId}`, {
        method: 'DELETE',
        cookie: adminCookie,
      });
      assert(del2.status === 404, `Second delete expected 404, got ${del2.status}`);

      const detail = await requestJson(`/announcements/${annId}`);
      assert(detail.status === 404, `Deleted detail expected 404, got ${detail.status}`);

      const searchRes = await requestJson(
        `/announcements?search=${encodeURIComponent(uniqueTitle)}`
      );
      assert(searchRes.status === 200, 'Public search failed');
      assert(
        !(searchRes.data.data || []).some((item) => item._id === annId),
        'Soft-deleted announcement leaked into public search'
      );

      const aggregateAfterDelete = await Announcement.aggregate([{ $count: 'total' }]);
      const countAfterDelete = aggregateAfterDelete[0]?.total || 0;
      assert(
        countAfterDelete === countBefore - 1,
        `Aggregate count should drop by 1 after soft delete (${countBefore} -> ${countAfterDelete})`
      );
    });

    await runCheck('Trash & restore permissions enforce 401/403 and ADMIN restore preserves author and createdAt', async () => {
      const guestTrash = await requestJson('/announcements/trash');
      assert(guestTrash.status === 401, `Guest trash expected 401, got ${guestTrash.status}`);

      const memberTrash = await requestJson('/announcements/trash', {
        cookie: regMember.cookie,
      });
      assert(memberTrash.status === 403, `Member trash expected 403, got ${memberTrash.status}`);

      const imamTrash = await requestJson('/announcements/trash', {
        cookie: regImam.cookie,
      });
      assert(imamTrash.status === 403, `Imam trash expected 403, got ${imamTrash.status}`);

      const adminTrash = await requestJson('/announcements/trash?limit=50', {
        cookie: adminCookie,
      });
      assert(adminTrash.status === 200, `Admin trash expected 200, got ${adminTrash.status}`);
      assert(
        (adminTrash.data.data || []).some((d) => d._id === annId),
        'Soft-deleted announcement missing from Admin trash list'
      );

      const imamRestore = await requestJson(`/announcements/${annId}/restore`, {
        method: 'POST',
        cookie: regImam.cookie,
      });
      assert(imamRestore.status === 403, `Imam restore expected 403, got ${imamRestore.status}`);

      const adminRestore = await requestJson(`/announcements/${annId}/restore`, {
        method: 'POST',
        cookie: adminCookie,
      });
      assert(adminRestore.status === 200, `Admin restore expected 200, got ${adminRestore.status}`);
      assert(adminRestore.data.data.title === uniqueTitle, 'Restored title changed');
      assert(
        adminRestore.data.data.createdAt === created.createdAt,
        'Restored createdAt must remain unchanged'
      );
      assert(
        adminRestore.data.data.author?._id === created.author?._id,
        'Restored author must remain unchanged'
      );

      const restoreAgain = await requestJson(`/announcements/${annId}/restore`, {
        method: 'POST',
        cookie: adminCookie,
      });
      assert(restoreAgain.status === 404, `Restoring active doc expected 404, got ${restoreAgain.status}`);

      const detailRestored = await requestJson(`/announcements/${annId}`);
      assert(detailRestored.status === 200, 'Restored announcement must be readable again');

      const auditRes = await requestJson('/audit-logs?limit=20', { cookie: adminCookie });
      const actions = new Set((auditRes.data.data || []).map((e) => e.action));
      assert(actions.has('announcements.deleted'), 'Missing announcements.deleted audit log');
      assert(actions.has('announcements.restored'), 'Missing announcements.restored audit log');
    });
  } finally {
    if (createdAnnouncementIds.length > 0) {
      const objIds = createdAnnouncementIds.map((id) => new mongoose.Types.ObjectId(id));
      await Announcement.hardDeleteByIds(objIds);
    }
    await closeDB().catch(() => {});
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
  console.log(`\nSoft Delete Summary: ${checks.length - failed.length}/${checks.length} passed`);
  if (failed.length > 0) process.exit(1);
};

main().catch((err) => {
  console.error('softdelete.smoke.test crashed:', err);
  process.exit(1);
});
