import 'dotenv/config';
import { ROLES } from '../src/config/constants.js';

/**
 * Phase 8 Profile, Password Change & Admin User Management smoke tests.
 * Deactivates all newly created test users in finally{}.
 */

const BASE_URL = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);

const SEED_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL;
const SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;

const checks = [];
const createdUserIds = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const assert = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const runCheck = async (name, fn) => {
  try {
    await fn();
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

  const data = await response.json().catch(() => null);
  const nextCookie = extractCookiePair(getSetCookieHeaders(response));
  return { status: response.status, data, headers: response.headers, cookie: nextCookie };
};

const registerMember = async (suffix, password = 'Password123') => {
  const email = `phase8.${suffix}.${Date.now()}@test.local`;
  const res = await requestJson('/auth/register', {
    method: 'POST',
    body: { name: `Phase8 ${suffix}`, email, password },
  });
  assert(res.status === 201 && res.cookie, `Register ${suffix} failed`);
  createdUserIds.push(res.data.data.user._id);
  return { user: res.data.data.user, cookie: res.cookie, email, password };
};

const loginUser = async (email, password) => {
  const res = await requestJson('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  return res;
};

const run = async () => {
  console.log(`\nRunning Phase 8 Profile & User Management smoke tests against ${BASE_URL}\n`);

  assert(
    SEED_ADMIN_EMAIL && SEED_ADMIN_PASSWORD,
    'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must exist in server/.env'
  );

  let adminCookie = '';
  let adminUser = null;
  let memberA = null;
  let imamA = null;

  try {
    await runCheck('Setup Admin, Member, and Imam accounts', async () => {
      const adminRes = await loginUser(SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD);
      assert(adminRes.status === 200 && adminRes.cookie, 'Admin login failed');
      adminCookie = adminRes.cookie;
      adminUser = adminRes.data.data.user;
      assert(typeof adminUser.mustChangePassword === 'boolean', 'login missing mustChangePassword');

      memberA = await registerMember('memberA');
      imamA = await registerMember('imamA');

      const promoteRes = await requestJson(`/users/${imamA.user._id}/role`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { role: ROLES.IMAM },
      });
      assert(promoteRes.status === 200, 'Failed promoting imamA');
    });

    await runCheck('Guest gets 401 on all /profile endpoints', async () => {
      const g = await requestJson('/profile');
      const p1 = await requestJson('/profile', { method: 'PATCH', body: { name: 'Guest' } });
      const p2 = await requestJson('/profile/password', {
        method: 'PATCH',
        body: { currentPassword: 'Password123', newPassword: 'Password456' },
      });
      assert(g.status === 401 && p1.status === 401 && p2.status === 401, 'Expected 401 for guest');
    });

    await runCheck('Member GET/PATCH own profile, rejects email/role/isActive, no-op 200, no password leak', async () => {
      const getRes = await requestJson('/profile', { cookie: memberA.cookie });
      assert(getRes.status === 200, `Expected 200 on GET /profile, got ${getRes.status}`);
      assert(Array.isArray(getRes.data?.data?.user?.permissions), 'Expected permissions on GET /profile');
      assert(!('password' in getRes.data.data.user), 'Password must never appear');

      const patchOk = await requestJson('/profile', {
        method: 'PATCH',
        cookie: memberA.cookie,
        body: { name: 'Updated Member A', phone: '+91 98765 00008' },
      });
      assert(patchOk.status === 200, `Expected 200, got ${patchOk.status}`);
      assert(patchOk.data.data.user.name === 'Updated Member A', 'Name not updated');

      const noopRes = await requestJson('/profile', {
        method: 'PATCH',
        cookie: memberA.cookie,
        body: { name: 'Updated Member A', phone: '+91 98765 00008' },
      });
      assert(noopRes.status === 200, 'No-op should return 200');

      const rejectEmail = await requestJson('/profile', {
        method: 'PATCH',
        cookie: memberA.cookie,
        body: { email: 'hack@test.local' },
      });
      const rejectRole = await requestJson('/profile', {
        method: 'PATCH',
        cookie: memberA.cookie,
        body: { role: ROLES.ADMIN },
      });
      const rejectActive = await requestJson('/profile', {
        method: 'PATCH',
        cookie: memberA.cookie,
        body: { isActive: false },
      });
      assert(
        rejectEmail.status === 400 && rejectRole.status === 400 && rejectActive.status === 400,
        'Restricted fields must fail with 400'
      );
    });

    await runCheck('Change password: wrong current (400 stays logged in), weak/same (400), fresh cookie kept & old cookie gets 401', async () => {
      const loginSecond = await loginUser(memberA.email, memberA.password);
      assert(loginSecond.status === 200 && loginSecond.cookie, 'Second device login failed');
      const oldDeviceCookie = loginSecond.cookie;

      // Advance >1s so JWT integer `iat` cleanly precedes `passwordChangedAt`
      await sleep(1150);

      const wrongCurr = await requestJson('/profile/password', {
        method: 'PATCH',
        cookie: memberA.cookie,
        body: { currentPassword: 'WrongPassword1', newPassword: 'NewPassword789' },
      });
      assert(wrongCurr.status === 400, `Expected 400 on wrong currentPassword, got ${wrongCurr.status}`);
      assert(
        wrongCurr.data?.errors?.some((e) => e.field === 'currentPassword'),
        'Expected currentPassword field error'
      );

      // Session must still be valid after 400 wrong currentPassword
      const stillLoggedIn = await requestJson('/auth/me', { cookie: memberA.cookie });
      assert(stillLoggedIn.status === 200, 'Wrong current password must not log user out');

      const weakRes = await requestJson('/profile/password', {
        method: 'PATCH',
        cookie: memberA.cookie,
        body: { currentPassword: memberA.password, newPassword: 'short' },
      });
      const sameRes = await requestJson('/profile/password', {
        method: 'PATCH',
        cookie: memberA.cookie,
        body: { currentPassword: memberA.password, newPassword: memberA.password },
      });
      assert(weakRes.status === 400 && sameRes.status === 400, 'Weak/same password must return 400');

      const nextPassword = 'BrandNewPassword2026!';
      const changeOk = await requestJson('/profile/password', {
        method: 'PATCH',
        cookie: memberA.cookie,
        body: { currentPassword: memberA.password, newPassword: nextPassword },
      });
      assert(changeOk.status === 200 && changeOk.cookie, 'Expected 200 and refreshed cookie');

      const activeDeviceCheck = await requestJson('/profile', { cookie: changeOk.cookie });
      assert(activeDeviceCheck.status === 200, 'Refreshed cookie must remain authenticated');

      const oldDeviceCheck = await requestJson('/profile', { cookie: oldDeviceCookie });
      assert(
        oldDeviceCheck.status === 401,
        `Old session cookie must fail with 401, got ${oldDeviceCheck.status}`
      );

      const oldLogin = await loginUser(memberA.email, memberA.password);
      assert(oldLogin.status === 401, 'Old password login must fail');

      const newLogin = await loginUser(memberA.email, nextPassword);
      assert(newLogin.status === 200, 'New password login must succeed');
      memberA.password = nextPassword;
      memberA.cookie = newLogin.cookie;
    });

    let createdUser = null;
    let tempPassword = '';

    await runCheck('Admin creates user (201, temp password once, Cache-Control: no-store); Member/Imam blocked (403)', async () => {
      const mCreate = await requestJson('/users', {
        method: 'POST',
        cookie: memberA.cookie,
        body: { name: 'Blocked', email: 'blocked@test.local', role: ROLES.MEMBER },
      });
      const iCreate = await requestJson('/users', {
        method: 'POST',
        cookie: imamA.cookie,
        body: { name: 'Blocked', email: 'blocked2@test.local', role: ROLES.MEMBER },
      });
      assert(mCreate.status === 403 && iCreate.status === 403, 'Expected 403 for non-admin');

      const targetEmail = `phase8.created.${Date.now()}@test.local`;
      const createRes = await requestJson('/users', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          name: 'Created User',
          email: targetEmail,
          role: ROLES.IMAM,
          phone: '+91 90000 11111',
        },
      });
      assert(createRes.status === 201, `Expected 201 creating user, got ${createRes.status}`);
      assert(
        createRes.headers.get('cache-control')?.includes('no-store'),
        'Expected Cache-Control: no-store on temp password creation response'
      );

      createdUser = createRes.data.data.user;
      tempPassword = createRes.data.data.temporaryPassword;
      createdUserIds.push(createdUser._id);
      assert(createdUser.mustChangePassword === true, 'Expected mustChangePassword true');
      assert(typeof tempPassword === 'string' && tempPassword.length === 12, 'Expected 12-char temp password');

      // Verify password & temporaryPassword are never exposed via GET endpoints
      const listRes = await requestJson(`/users?search=${encodeURIComponent(targetEmail)}`, {
        cookie: adminCookie,
      });
      const detailRes = await requestJson(`/users/${createdUser._id}`, { cookie: adminCookie });
      assert(detailRes.status === 200, 'Expected 200 on GET /users/:id');
      assert(typeof detailRes.data.data.user.announcementsCount === 'number', 'Expected announcementsCount');
      assert(!('password' in detailRes.data.data.user), 'Password leaked on detail');
      assert(!('temporaryPassword' in detailRes.data.data.user), 'Temp password leaked on detail');
      assert(listRes.data.data.every((u) => !('temporaryPassword' in u)), 'Temp password leaked on list');
    });

    await runCheck('Temp-password user gets 403 PASSWORD_CHANGE_REQUIRED on protected routes until changing password', async () => {
      const tempLogin = await loginUser(createdUser.email, tempPassword);
      assert(tempLogin.status === 200 && tempLogin.cookie, 'Temp user login failed');
      assert(tempLogin.data.data.user.mustChangePassword === true, 'Login missing mustChangePassword true');
      const tCookie = tempLogin.cookie;

      // Allowed endpoints
      const meRes = await requestJson('/auth/me', { cookie: tCookie });
      const pubPrayer = await requestJson('/prayer-times', { cookie: tCookie });
      assert(meRes.status === 200 && pubPrayer.status === 200, 'Allowed/public endpoints must pass');

      // Blocked protected endpoints
      const profGet = await requestJson('/profile', { cookie: tCookie });
      const annPost = await requestJson('/announcements', {
        method: 'POST',
        cookie: tCookie,
        body: { title: 'Blocked', content: 'Should be blocked until password changed' },
      });
      assert(
        profGet.status === 403 &&
          profGet.data?.code === 'PASSWORD_CHANGE_REQUIRED' &&
          annPost.status === 403 &&
          annPost.data?.code === 'PASSWORD_CHANGE_REQUIRED',
        'Protected endpoints must return 403 PASSWORD_CHANGE_REQUIRED'
      );

      // Change temporary password
      const finalPw = 'ResolvedTemp2026!';
      const resolvedRes = await requestJson('/profile/password', {
        method: 'PATCH',
        cookie: tCookie,
        body: { currentPassword: tempPassword, newPassword: finalPw },
      });
      assert(resolvedRes.status === 200 && resolvedRes.cookie, 'Temp user password change failed');
      assert(resolvedRes.data.data.user.mustChangePassword === false, 'Flag should clear');

      const unlockedGet = await requestJson('/profile', { cookie: resolvedRes.cookie });
      assert(unlockedGet.status === 200, 'Access should unlock after password change');
      createdUser.cookie = resolvedRes.cookie;
      createdUser.password = finalPw;
    });

    await runCheck('Admin reset-password kills old sessions, rejects self reset (400), Member/Imam blocked (403)', async () => {
      const mReset = await requestJson(`/users/${createdUser._id}/reset-password`, {
        method: 'POST',
        cookie: memberA.cookie,
      });
      const iReset = await requestJson(`/users/${createdUser._id}/reset-password`, {
        method: 'POST',
        cookie: imamA.cookie,
      });
      const selfReset = await requestJson(`/users/${adminUser._id}/reset-password`, {
        method: 'POST',
        cookie: adminCookie,
      });
      assert(
        mReset.status === 403 && iReset.status === 403 && selfReset.status === 400,
        'Reset-password permission/self guards failed'
      );

      await sleep(1150);

      const resetRes = await requestJson(`/users/${createdUser._id}/reset-password`, {
        method: 'POST',
        cookie: adminCookie,
      });
      assert(resetRes.status === 200 && resetRes.data.data.temporaryPassword, 'Admin reset failed');
      assert(
        resetRes.headers.get('cache-control')?.includes('no-store'),
        'Expected Cache-Control: no-store on password reset'
      );

      const deadSession = await requestJson('/profile', { cookie: createdUser.cookie });
      assert(deadSession.status === 401, `Old session must return 401, got ${deadSession.status}`);

      const relogin = await loginUser(createdUser.email, resetRes.data.data.temporaryPassword);
      assert(
        relogin.status === 200 && relogin.data.data.user.mustChangePassword === true,
        'New temporary password must work with mustChangePassword=true'
      );
    });

    await runCheck('Admin PATCH /users/:id details & GET /users sort whitelist + public endpoints intact', async () => {
      const detailsOk = await requestJson(`/users/${createdUser._id}`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { name: 'Renamed Imam', phone: '' },
      });
      assert(
        detailsOk.status === 200 && detailsOk.data.data.user.name === 'Renamed Imam',
        'Details update failed'
      );

      const rejectEmail = await requestJson(`/users/${createdUser._id}`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { email: 'blocked@test.local' },
      });
      const rejectRole = await requestJson(`/users/${createdUser._id}`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { role: ROLES.ADMIN },
      });
      assert(rejectEmail.status === 400 && rejectRole.status === 400, 'Expected 400 on email/role');

      const sortOk = await requestJson('/users?sort=name&order=asc&limit=5', {
        cookie: adminCookie,
      });
      const badSort = await requestJson('/users?sort=password', { cookie: adminCookie });
      assert(sortOk.status === 200 && badSort.status === 400, 'Sort whitelist check failed');

      // Existing self-role guard + public guest access
      const selfRole = await requestJson(`/users/${adminUser._id}/role`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { role: ROLES.MEMBER },
      });
      const pubSettings = await requestJson('/settings');
      assert(selfRole.status === 400 && pubSettings.status === 200, 'Self role or public GET broken');
    });
  } finally {
    if (adminCookie && createdUserIds.length > 0) {
      for (const id of createdUserIds) {
        await requestJson(`/users/${id}/status`, {
          method: 'PATCH',
          cookie: adminCookie,
          body: { isActive: false },
        }).catch(() => {});
      }
      console.log(
        '\nNote: Test users created by this script remain in MongoDB (deactivated) and can be deleted from Atlas.'
      );
    }
  }

  const passed = checks.filter((c) => c.status === 'PASS').length;
  console.log(`\nSummary: ${passed}/${checks.length} passed`);

  if (passed !== checks.length) {
    process.exit(1);
  }
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
