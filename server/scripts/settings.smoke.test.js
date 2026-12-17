import 'dotenv/config';
import { ROLES } from '../src/config/constants.js';

/**
 * Phase 7 Masjid Settings & Safe Upload smoke tests.
 * Snapshots existing settings before testing and restores them in finally{}.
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
    const outcome = await fn();
    if (outcome === 'SKIP') {
      checks.push({ name, status: 'SKIP' });
      console.log(`SKIP: ${name}`);
      return;
    }
    checks.push({ name, status: 'PASS' });
    console.log(`PASS: ${name}`);
  } catch (error) {
    checks.push({ name, status: 'FAIL', error: error.message });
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
  let finalBody;

  if (body instanceof FormData) {
    finalBody = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    finalBody = JSON.stringify(body);
  }

  if (cookie) {
    headers.Cookie = cookie;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: finalBody,
  });

  const data = await response.json();
  const cookiePair = extractCookiePair(getSetCookieHeaders(response));
  return { status: response.status, data, cookiePair };
};

// Minimal valid 1x1 PNG buffer (68 bytes)
const TINY_PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

const main = async () => {
  console.log(`Running Phase 7 Settings smoke tests against ${BASE_URL}\n`);

  const stamp = Date.now();
  const password = 'Password123';

  let snapshot = null;
  let adminCookie = '';
  let imamCookie = '';
  let imamId = '';
  let memberCookie = '';
  let memberId = '';

  try {
    await runCheck('Snapshot public settings and setup Admin, Imam, Member', async () => {
      assert(
        SEED_ADMIN_EMAIL && SEED_ADMIN_PASSWORD,
        'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in server/.env'
      );

      const initialGet = await requestJson('/settings');
      assert(initialGet.status === 200, `Expected 200, got ${initialGet.status}`);
      snapshot = initialGet.data.data;

      assert(
        snapshot.imagePublicIds === undefined,
        'Public GET must never expose imagePublicIds'
      );
      assert(
        snapshot.uploadsEnabled === undefined,
        'Public GET must never expose uploadsEnabled'
      );
      if (snapshot.updatedBy) {
        assert(
          typeof snapshot.updatedBy.name === 'string' &&
            snapshot.updatedBy.email === undefined,
          'updatedBy must only expose name'
        );
      }

      const adminRes = await requestJson('/auth/login', {
        method: 'POST',
        body: { email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD },
      });
      assert(adminRes.status === 200, `Admin login expected 200, got ${adminRes.status}`);
      adminCookie = adminRes.cookiePair;

      const memberReg = await requestJson('/auth/register', {
        method: 'POST',
        body: {
          name: 'Settings Member',
          email: `settings.mem+${stamp}@example.com`,
          password,
        },
      });
      assert(memberReg.status === 201, `Member register expected 201, got ${memberReg.status}`);
      memberCookie = memberReg.cookiePair;
      memberId = memberReg.data.data.user._id;

      const imamReg = await requestJson('/auth/register', {
        method: 'POST',
        body: {
          name: 'Settings Imam',
          email: `settings.imam+${stamp}@example.com`,
          password,
        },
      });
      assert(imamReg.status === 201, `Imam register expected 201, got ${imamReg.status}`);
      imamCookie = imamReg.cookiePair;
      imamId = imamReg.data.data.user._id;

      const prom = await requestJson(`/users/${imamId}/role`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { role: ROLES.IMAM },
      });
      assert(prom.status === 200, 'Imam promotion expected 200');
    });

    await runCheck(
      'Guest 401, MEMBER 403, IMAM 403 on PATCH /settings and GET /admin-meta',
      async () => {
        const guestPatch = await requestJson('/settings', {
          method: 'PATCH',
          body: { tagline: 'Guest Attempt' },
        });
        assert(guestPatch.status === 401, `Guest PATCH expected 401, got ${guestPatch.status}`);

        const memberPatch = await requestJson('/settings', {
          method: 'PATCH',
          cookie: memberCookie,
          body: { tagline: 'Member Attempt' },
        });
        assert(memberPatch.status === 403, `Member PATCH expected 403, got ${memberPatch.status}`);

        const imamPatch = await requestJson('/settings', {
          method: 'PATCH',
          cookie: imamCookie,
          body: { tagline: 'Imam Attempt' },
        });
        assert(imamPatch.status === 403, `Imam PATCH expected 403, got ${imamPatch.status}`);

        const imamMeta = await requestJson('/settings/admin-meta', {
          cookie: imamCookie,
        });
        assert(imamMeta.status === 403, `Imam admin-meta expected 403, got ${imamMeta.status}`);
      }
    );

    await runCheck(
      'ADMIN PATCH updates settings, stays singleton, visible on GET, and no-op returns 200',
      async () => {
        const nextTagline = `House of Light ${stamp}`;
        const patchRes = await requestJson('/settings', {
          method: 'PATCH',
          cookie: adminCookie,
          body: { tagline: nextTagline, establishedYear: 2005 },
        });
        assert(patchRes.status === 200, `Admin PATCH expected 200, got ${patchRes.status}`);
        assert(patchRes.data.data.tagline === nextTagline, 'Tagline not updated');
        assert(
          patchRes.data.data._id === snapshot._id,
          'Settings must remain a single document (singleton _id mismatch)'
        );
        assert(
          patchRes.data.data.imagePublicIds === undefined,
          'imagePublicIds must never be returned'
        );

        const publicAfter = await requestJson('/settings');
        assert(publicAfter.data.data.tagline === nextTagline, 'Public GET did not reflect update');

        const noopRes = await requestJson('/settings', {
          method: 'PATCH',
          cookie: adminCookie,
          body: { tagline: nextTagline },
        });
        assert(noopRes.status === 200, `No-op PATCH expected 200, got ${noopRes.status}`);
      }
    );

    await runCheck(
      'Validation rejects bad phone, bad email, bad URLs, heroImageUrl/photoUrl, unknown fields, and empty body',
      async () => {
        const invalidCases = [
          { phone: 'not-a-phone' },
          { email: 'bad-email' },
          { facebookUrl: 'javascript:alert(1)' },
          { googleMapsUrl: 'http://maps.google.com/?q=Masjid' },
          { googleMapsUrl: 'https://evil.example.com/maps' },
          { heroImageUrl: 'https://evil.example.com/hero.jpg' },
          { photoUrl: 'https://evil.example.com/photo.jpg' },
          { unknownKey: 'disallowed' },
          {},
        ];

        for (const payload of invalidCases) {
          const res = await requestJson('/settings', {
            method: 'PATCH',
            cookie: adminCookie,
            body: payload,
          });
          assert(
            res.status === 400,
            `Expected 400 for ${JSON.stringify(payload)}, got ${res.status}`
          );
        }
      }
    );

    await runCheck(
      'Upload endpoints enforce 401/403, missing file (400), and magic-byte check (fake text renamed .jpg -> 400)',
      async () => {
        const guestUpload = await requestJson('/settings/images/hero', {
          method: 'POST',
        });
        assert(guestUpload.status === 401, `Guest upload expected 401, got ${guestUpload.status}`);

        const memberUpload = await requestJson('/settings/images/hero', {
          method: 'POST',
          cookie: memberCookie,
        });
        assert(memberUpload.status === 403, `Member upload expected 403, got ${memberUpload.status}`);

        const imamUpload = await requestJson('/settings/images/hero', {
          method: 'POST',
          cookie: imamCookie,
        });
        assert(imamUpload.status === 403, `Imam upload expected 403, got ${imamUpload.status}`);

        const noFile = await requestJson('/settings/images/hero', {
          method: 'POST',
          cookie: adminCookie,
        });
        assert(noFile.status === 400, `Admin missing file expected 400, got ${noFile.status}`);

        const fakeForm = new FormData();
        fakeForm.append(
          'image',
          new Blob(['not really an image'], { type: 'image/jpeg' }),
          'fake.jpg'
        );
        const spoofedUpload = await requestJson('/settings/images/hero', {
          method: 'POST',
          cookie: adminCookie,
          body: fakeForm,
        });
        assert(
          spoofedUpload.status === 400,
          `Spoofed .jpg magic-byte check expected 400, got ${spoofedUpload.status}`
        );
      }
    );

    await runCheck(
      'Real PNG upload returns 503 if Cloudinary unconfigured (or 200 when configured)',
      async () => {
        const metaRes = await requestJson('/settings/admin-meta', {
          cookie: adminCookie,
        });
        assert(metaRes.status === 200, `admin-meta expected 200, got ${metaRes.status}`);

        const realForm = new FormData();
        realForm.append(
          'image',
          new Blob([TINY_PNG_BYTES], { type: 'image/png' }),
          'pixel.png'
        );
        const uploadRes = await requestJson('/settings/images/photo', {
          method: 'POST',
          cookie: adminCookie,
          body: realForm,
        });

        if (!metaRes.data.data.uploadsEnabled) {
          assert(
            uploadRes.status === 503,
            `Unconfigured Cloudinary expected 503, got ${uploadRes.status}`
          );
          return 'SKIP';
        }

        assert(uploadRes.status === 200, `Configured upload expected 200, got ${uploadRes.status}`);
        const delRes = await requestJson('/settings/images/photo', {
          method: 'DELETE',
          cookie: adminCookie,
        });
        assert(delRes.status === 200, `Delete uploaded image expected 200, got ${delRes.status}`);
        return 'PASS';
      }
    );
  } finally {
    if (adminCookie && snapshot) {
      await requestJson('/settings', {
        method: 'PATCH',
        cookie: adminCookie,
        body: {
          name: snapshot.name,
          arabicName: snapshot.arabicName,
          tagline: snapshot.tagline || '',
          welcomeMessage: snapshot.welcomeMessage || '',
          aboutText: snapshot.aboutText || '',
          establishedYear: snapshot.establishedYear ?? null,
          openingNote: snapshot.openingNote || '',
          address: snapshot.address || '',
          phone: snapshot.phone || '',
          email: snapshot.email || '',
          whatsappNumber: snapshot.whatsappNumber || '',
          googleMapsUrl: snapshot.googleMapsUrl || '',
          facebookUrl: snapshot.facebookUrl || '',
          instagramUrl: snapshot.instagramUrl || '',
          youtubeUrl: snapshot.youtubeUrl || '',
        },
      });
    }

    if (adminCookie) {
      for (const uid of [memberId, imamId]) {
        if (!uid) continue;
        await requestJson(`/users/${uid}/status`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { isActive: false },
        }).catch(() => {});
      }
    }

    console.log('\nRestore complete: MasjidSettings restored and test users deactivated.');
  }

  const failed = checks.filter((c) => c.status === 'FAIL');
  const skipped = checks.filter((c) => c.status === 'SKIP').length;
  console.log(
    `\nSummary: ${checks.length - failed.length - skipped}/${checks.length} passed (${skipped} skipped)`
  );

  if (failed.length > 0) {
    process.exit(1);
  }
  process.exit(0);
};

main().catch((error) => {
  console.error('Settings smoke test runner crashed:', error.message);
  process.exit(1);
});
