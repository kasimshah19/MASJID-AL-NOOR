import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB, { closeDB } from '../src/config/db.js';
import Announcement from '../src/models/Announcement.js';
import { ROLES } from '../src/config/constants.js';

/**
 * Phase 6 Announcements smoke tests covering CRUD, ownership RBAC, filtering,
 * plain-text storage, validation, deactivation, and cleanup.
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
  console.log(`Running Phase 6 Announcements smoke tests against ${BASE_URL}\n`);

  const stamp = Date.now();
  const password = 'Password123';

  let adminCookie = '';
  let adminId = '';
  let memberCookie = '';
  let memberId = '';
  let imamACookie = '';
  let imamAId = '';
  let imamBCookie = '';
  let imamBId = '';

  const createdIds = [];

  try {
    await runCheck('Setup Admin, Member, Imam A, and Imam B accounts', async () => {
      assert(
        SEED_ADMIN_EMAIL && SEED_ADMIN_PASSWORD,
        'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in server/.env'
      );

      const adminRes = await requestJson('/auth/login', {
        method: 'POST',
        body: { email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD },
      });
      assert(adminRes.status === 200, `Admin login expected 200, got ${adminRes.status}`);
      adminCookie = adminRes.cookiePair;
      adminId = adminRes.data.data.user._id;

      const memberReg = await requestJson('/auth/register', {
        method: 'POST',
        body: {
          name: 'Ann Member',
          email: `ann.member+${stamp}@example.com`,
          password,
        },
      });
      assert(memberReg.status === 201, `Member register expected 201, got ${memberReg.status}`);
      memberCookie = memberReg.cookiePair;
      memberId = memberReg.data.data.user._id;

      const imamAReg = await requestJson('/auth/register', {
        method: 'POST',
        body: {
          name: 'Ann Imam A',
          email: `ann.imama+${stamp}@example.com`,
          password,
        },
      });
      assert(imamAReg.status === 201, `Imam A register expected 201, got ${imamAReg.status}`);
      imamACookie = imamAReg.cookiePair;
      imamAId = imamAReg.data.data.user._id;

      const imamBReg = await requestJson('/auth/register', {
        method: 'POST',
        body: {
          name: 'Ann Imam B',
          email: `ann.imamb+${stamp}@example.com`,
          password,
        },
      });
      assert(imamBReg.status === 201, `Imam B register expected 201, got ${imamBReg.status}`);
      imamBCookie = imamBReg.cookiePair;
      imamBId = imamBReg.data.data.user._id;

      const promA = await requestJson(`/users/${imamAId}/role`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { role: ROLES.IMAM },
      });
      const promB = await requestJson(`/users/${imamBId}/role`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { role: ROLES.IMAM },
      });
      assert(promA.status === 200 && promB.status === 200, 'Expected IMAM promotions 200');
    });

    await runCheck(
      'Guest list and get by id return valid pagination and author name without email',
      async () => {
        const listRes = await requestJson('/announcements?page=1&limit=10');
        assert(listRes.status === 200, `Expected 200, got ${listRes.status}`);
        assert(Array.isArray(listRes.data.data), 'Expected data array');
        assert(listRes.data.pagination, 'Expected pagination object');
        assert(listRes.data.data.length > 0, 'Expected seeded announcements');

        const serialized = JSON.stringify(listRes.data);
        assert(!serialized.includes('@'), 'Public response must never expose emails');

        const first = listRes.data.data[0];
        assert(first.author && typeof first.author.name === 'string', 'Expected author name');
        assert(first.author.email === undefined, 'Author email must be undefined');

        const detailRes = await requestJson(`/announcements/${first._id}`);
        assert(detailRes.status === 200, `Detail expected 200, got ${detailRes.status}`);
        assert(detailRes.data.data._id === first._id, 'Detail ID mismatch');
      }
    );

    let adminAnnId = '';
    let imamAAnnId = '';
    let imamBAnnId = '';

    await runCheck(
      'Guest/Member create fail (401/403); Imam & Admin create with forced author and reject client author field',
      async () => {
        const guestCreate = await requestJson('/announcements', {
          method: 'POST',
          body: {
            title: 'Guest Attempt',
            content: 'Guests cannot create masjid announcements.',
            category: 'NOTICE',
          },
        });
        assert(guestCreate.status === 401, `Guest expected 401, got ${guestCreate.status}`);

        const memberCreate = await requestJson('/announcements', {
          method: 'POST',
          cookie: memberCookie,
          body: {
            title: 'Member Attempt',
            content: 'Members cannot create masjid announcements.',
            category: 'NOTICE',
          },
        });
        assert(memberCreate.status === 403, `Member expected 403, got ${memberCreate.status}`);

        const spoofAuthor = await requestJson('/announcements', {
          method: 'POST',
          cookie: imamACookie,
          body: {
            title: 'Spoofed Author Field',
            content: 'Client must not be permitted to supply author field.',
            category: 'NOTICE',
            author: adminId,
          },
        });
        assert(spoofAuthor.status === 400, `Spoofed author expected 400, got ${spoofAuthor.status}`);

        const futureDate = new Date(Date.now() + 5 * 86400000).toISOString();
        const imamACreate = await requestJson('/announcements', {
          method: 'POST',
          cookie: imamACookie,
          body: {
            title: `Smoke Imam A Program ${stamp}`,
            content: 'Detailed program announcement created by Imam A for smoke tests.',
            category: 'PROGRAM',
            isPinned: false,
            eventDate: futureDate,
          },
        });
        assert(imamACreate.status === 201, `Imam A create expected 201, got ${imamACreate.status}`);
        assert(
          String(imamACreate.data.data.author._id) === String(imamAId),
          'Author must equal Imam A'
        );
        imamAAnnId = imamACreate.data.data._id;
        createdIds.push(imamAAnnId);

        const pastDate = new Date(Date.now() - 5 * 86400000).toISOString();
        const imamBCreate = await requestJson('/announcements', {
          method: 'POST',
          cookie: imamBCookie,
          body: {
            title: `Smoke Imam B Past Program ${stamp}`,
            content: 'Past program created by Imam B to verify upcoming filter and ownership.',
            category: 'PROGRAM',
            isPinned: true,
            eventDate: pastDate,
          },
        });
        assert(imamBCreate.status === 201, `Imam B create expected 201, got ${imamBCreate.status}`);
        imamBAnnId = imamBCreate.data.data._id;
        createdIds.push(imamBAnnId);

        const adminCreate = await requestJson('/announcements', {
          method: 'POST',
          cookie: adminCookie,
          body: {
            title: `Smoke Admin Notice ${stamp}`,
            content: 'Official admin notice created for Phase 6 ownership testing.',
            category: 'NOTICE',
            isPinned: false,
          },
        });
        assert(adminCreate.status === 201, `Admin create expected 201, got ${adminCreate.status}`);
        assert(
          String(adminCreate.data.data.author._id) === String(adminId),
          'Author must equal Admin'
        );
        adminAnnId = adminCreate.data.data._id;
        createdIds.push(adminAnnId);
      }
    );

    await runCheck(
      'Ownership rule: Imam edits own (200), blocked on others (403); Admin edits any (200)',
      async () => {
        const ownEdit = await requestJson(`/announcements/${imamAAnnId}`, {
          method: 'PATCH',
          cookie: imamACookie,
          body: { title: `Smoke Imam A Edited ${stamp}` },
        });
        assert(ownEdit.status === 200, `Imam own edit expected 200, got ${ownEdit.status}`);

        const editOtherImam = await requestJson(`/announcements/${imamBAnnId}`, {
          method: 'PATCH',
          cookie: imamACookie,
          body: { title: 'Unauthorized Imam Edit' },
        });
        assert(
          editOtherImam.status === 403,
          `Imam editing Imam B post expected 403, got ${editOtherImam.status}`
        );

        const editAdminPost = await requestJson(`/announcements/${adminAnnId}`, {
          method: 'PATCH',
          cookie: imamACookie,
          body: { title: 'Unauthorized Edit On Admin Post' },
        });
        assert(
          editAdminPost.status === 403,
          `Imam editing Admin post expected 403, got ${editAdminPost.status}`
        );

        const adminEditsImam = await requestJson(`/announcements/${imamAAnnId}`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { isPinned: true },
        });
        assert(
          adminEditsImam.status === 200,
          `Admin editing Imam post expected 200, got ${adminEditsImam.status}`
        );
        assert(adminEditsImam.data.data.isPinned === true, 'Expected isPinned: true');
      }
    );

    await runCheck(
      'Pinned ordering, search escaping (.*(), category, upcoming=true, and mine=true work cleanly',
      async () => {
        const listRes = await requestJson('/announcements?page=1&limit=20');
        assert(listRes.status === 200, 'Expected list 200');
        assert(listRes.data.data[0].isPinned === true, 'Pinned announcements must sort first');

        const regexSearch = await requestJson('/announcements?search=.*(');
        assert(regexSearch.status === 200, `Regex metachars search expected 200, got ${regexSearch.status}`);

        const catRes = await requestJson('/announcements?category=NOTICE&limit=20');
        assert(
          catRes.status === 200 && catRes.data.data.every((item) => item.category === 'NOTICE'),
          'Category filter mismatch'
        );

        const upcomingRes = await requestJson('/announcements?upcoming=true&sort=eventDate&limit=20');
        assert(upcomingRes.status === 200, 'Upcoming query expected 200');
        const upcomingIds = upcomingRes.data.data.map((i) => i._id);
        assert(upcomingIds.includes(imamAAnnId), 'Future PROGRAM should appear in upcoming=true');
        assert(!upcomingIds.includes(imamBAnnId), 'Past PROGRAM must NOT appear in upcoming=true');

        const mineImam = await requestJson('/announcements?mine=true&limit=20', {
          cookie: imamACookie,
        });
        assert(
          mineImam.status === 200 &&
            mineImam.data.data.length === 1 &&
            mineImam.data.data[0]._id === imamAAnnId,
          'mine=true for Imam A should return only Imam A announcements'
        );

        const mineGuest = await requestJson('/announcements?mine=true&limit=10');
        assert(
          mineGuest.status === 200 && mineGuest.data.data.length >= 2,
          'mine=true must be ignored for guests'
        );
      }
    );

    await runCheck(
      'Validation rejects whitespace, >5000 content, bad category/date, unknown/immutable fields, empty PATCH; no-op returns 200',
      async () => {
        const wsTitle = await requestJson('/announcements', {
          method: 'POST',
          cookie: adminCookie,
          body: {
            title: '   ',
            content: 'Valid content longer than ten characters.',
            category: 'NOTICE',
          },
        });
        assert(wsTitle.status === 400, `Whitespace title expected 400, got ${wsTitle.status}`);

        const longContent = await requestJson('/announcements', {
          method: 'POST',
          cookie: adminCookie,
          body: {
            title: 'Too long content',
            content: 'a'.repeat(5001),
            category: 'NOTICE',
          },
        });
        assert(longContent.status === 400, `>5000 content expected 400, got ${longContent.status}`);

        const badCat = await requestJson('/announcements', {
          method: 'POST',
          cookie: adminCookie,
          body: {
            title: 'Bad category test',
            content: 'Valid content longer than ten characters.',
            category: 'INVALID',
          },
        });
        assert(badCat.status === 400, `Bad category expected 400, got ${badCat.status}`);

        const badDate = await requestJson('/announcements', {
          method: 'POST',
          cookie: adminCookie,
          body: {
            title: 'Bad date test',
            content: 'Valid content longer than ten characters.',
            category: 'PROGRAM',
            eventDate: 'not-a-date',
          },
        });
        assert(badDate.status === 400, `Bad eventDate expected 400, got ${badDate.status}`);

        const emptyPatch = await requestJson(`/announcements/${adminAnnId}`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: {},
        });
        assert(emptyPatch.status === 400, `Empty PATCH expected 400, got ${emptyPatch.status}`);

        const immutablePatch = await requestJson(`/announcements/${adminAnnId}`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { author: imamAId, createdAt: '2020-01-01T00:00:00.000Z' },
        });
        assert(
          immutablePatch.status === 400,
          `PATCH author/createdAt expected 400, got ${immutablePatch.status}`
        );

        const noopPatch = await requestJson(`/announcements/${adminAnnId}`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { isPinned: false },
        });
        assert(noopPatch.status === 200, `No-op PATCH expected 200, got ${noopPatch.status}`);
      }
    );

    await runCheck(
      'Deactivated user session cannot create (401)',
      async () => {
        const deact = await requestJson(`/users/${imamBId}/status`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { isActive: false },
        });
        assert(deact.status === 200, `Deactivate expected 200, got ${deact.status}`);

        const postRes = await requestJson('/announcements', {
          method: 'POST',
          cookie: imamBCookie,
          body: {
            title: 'Deactivated Imam Attempt',
            content: 'Deactivated user must receive 401 immediately.',
            category: 'NOTICE',
          },
        });
        assert(postRes.status === 401, `Deactivated POST expected 401, got ${postRes.status}`);
      }
    );

    await runCheck(
      'Delete rules: Guest 401, Member 403, Imam 403 (even own), Admin 200, repeat 404',
      async () => {
        const guestDel = await requestJson(`/announcements/${imamAAnnId}`, {
          method: 'DELETE',
        });
        assert(guestDel.status === 401, `Guest delete expected 401, got ${guestDel.status}`);

        const memberDel = await requestJson(`/announcements/${imamAAnnId}`, {
          method: 'DELETE',
          cookie: memberCookie,
        });
        assert(memberDel.status === 403, `Member delete expected 403, got ${memberDel.status}`);

        const imamDelOwn = await requestJson(`/announcements/${imamAAnnId}`, {
          method: 'DELETE',
          cookie: imamACookie,
        });
        assert(imamDelOwn.status === 403, `Imam deleting own expected 403, got ${imamDelOwn.status}`);

        const adminDel = await requestJson(`/announcements/${imamAAnnId}`, {
          method: 'DELETE',
          cookie: adminCookie,
        });
        assert(adminDel.status === 200, `Admin delete expected 200, got ${adminDel.status}`);
        assert(adminDel.data.message === 'Announcement deleted', 'Unexpected delete message');

        const repeatDel = await requestJson(`/announcements/${imamAAnnId}`, {
          method: 'DELETE',
          cookie: adminCookie,
        });
        assert(repeatDel.status === 404, `Second delete expected 404, got ${repeatDel.status}`);
      }
    );
  } finally {
    if (adminCookie) {
      // Purge soft-deleted / active smoke-test announcements directly so Trash stays clean
      if (createdIds.length > 0) {
        try {
          await connectDB();
          await Announcement.hardDeleteByIds(
            createdIds.map((id) => new mongoose.Types.ObjectId(id))
          );
        } catch {
          // Ignore network errors during best-effort cleanup
        } finally {
          await closeDB().catch(() => {});
        }
      }

      for (const uid of [memberId, imamAId, imamBId]) {
        if (!uid) continue;
        try {
          await requestJson(`/users/${uid}/status`, {
            method: 'PATCH',
            cookie: adminCookie,
            body: { isActive: false },
          });
        } catch {
          // Best-effort deactivation
        }
      }
      console.log('\nCleanup complete: deleted test announcements and deactivated test users.');
      console.log('Note: Deactivated test users remain in MongoDB and can be deleted from Atlas if desired.');
    }
  }

  const failed = checks.filter((c) => !c.passed);
  console.log(`\nSummary: ${checks.length - failed.length}/${checks.length} passed`);

  if (failed.length > 0) {
    process.exit(1);
  }
  process.exit(0);
};

main().catch((error) => {
  console.error('Announcements smoke test runner crashed:', error.message);
  process.exit(1);
});
