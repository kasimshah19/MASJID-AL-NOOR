import 'dotenv/config';
import { spawn } from 'node:child_process';
import jwt from 'jsonwebtoken';
import { ROLES } from '../src/config/constants.js';

/**
 * Phase 9 Comprehensive Security Verification Suite.
 * Note: Per-account throttle verification assumes development AUTH_RATE_LIMIT_MAX >= 20
 * so IP rate limits do not mask the 6th failed attempt on the same email.
 */

const BASE_URL = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);
const ORIGIN_HEADER = process.env.CLIENT_URL?.split(',')[0]?.trim() || 'http://localhost:5173';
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
    const out = await fn();
    if (out === 'SKIP') {
      checks.push({ name, status: 'SKIP' });
      console.log(`SKIP: ${name}`);
      return;
    }
    checks.push({ name, status: 'PASS' });
    console.log(`PASS: ${name}`);
  } catch (err) {
    checks.push({ name, status: 'FAIL', error: err.message });
    console.error(`FAIL: ${name} -> ${err.message}`);
  }
};

const getSetCookies = (res) =>
  typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : res.headers.get('set-cookie')
    ? [res.headers.get('set-cookie')]
    : [];

const extractTokenCookie = (res) => {
  for (const raw of getSetCookies(res)) {
    const pair = raw.split(';')[0]?.trim();
    if (pair?.startsWith('masjid_token=')) return pair;
  }
  return '';
};

const spawnServerAndWait = async (envOverrides, port) => {
  const child = spawn(process.execPath, ['src/server.js'], {
    env: { ...process.env, ...envOverrides, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  const exitedPromise = new Promise((resolve) => {
    child.on('exit', (code) => resolve({ code, stderr }));
  });

  const deadline = Date.now() + 12_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      return { child, exitCode: child.exitCode, stderr };
    }
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (r.ok) {
        return { child, exitCode: null, stderr, exitedPromise };
      }
    } catch {
      // Waiting for boot
    }
    await sleep(250);
  }

  return { child, exitCode: child.exitCode, stderr };
};

const run = async () => {
  console.log(`\nRunning Phase 9 security verification suite against ${BASE_URL}\n`);

  let adminCookie = '';
  let memberUser = null;

  try {
    const adminLogin = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD }),
    });
    assert(adminLogin.status === 200, 'Admin login failed');
    adminCookie = extractTokenCookie(adminLogin);

    const regEmail = `sec.member.${Date.now()}@test.local`;
    const regPassword = 'Password123!';
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Security Tester', email: regEmail, password: regPassword }),
    });
    const regJson = await regRes.json();
    assert(regRes.status === 201, 'Member test registration failed');
    memberUser = { ...regJson.data.user, password: regPassword, cookie: extractTokenCookie(regRes) };
    createdUserIds.push(memberUser._id);

    await runCheck('Security headers, X-Request-Id, Compression, and hidden X-Powered-By', async () => {
      const res = await fetch(`${BASE_URL}/settings`, {
        headers: { 'Accept-Encoding': 'gzip' },
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(res.headers.get('content-security-policy')?.includes("default-src 'none'"), 'Missing strict API CSP');
      assert(res.headers.get('x-content-type-options') === 'nosniff', 'Missing nosniff');
      assert(res.headers.get('x-frame-options') === 'DENY', 'Missing frameguard DENY');
      assert(res.headers.get('referrer-policy') === 'no-referrer', 'Missing no-referrer');
      assert(!res.headers.get('x-powered-by'), 'X-Powered-By must not be sent');
      assert(Boolean(res.headers.get('x-request-id')), 'Missing X-Request-Id');

      if (BASE_URL.startsWith('https://')) {
        assert(Boolean(res.headers.get('strict-transport-security')), 'Missing HSTS on HTTPS');
      }
      // Note: Node fetch auto-decompresses gzip when Content-Encoding: gzip is sent, or verify vary/content-encoding
      assert(
        res.headers.get('vary')?.toLowerCase().includes('accept-encoding') ||
          Boolean(res.headers.get('content-encoding')),
        'Compression middleware Vary/encoding header missing'
      );
    });

    await runCheck('CORS exact allowlist vs evil origin denial (GET + OPTIONS preflight)', async () => {
      const good = await fetch(`${BASE_URL}/settings`, {
        headers: { Origin: ORIGIN_HEADER },
      });
      assert(good.headers.get('access-control-allow-origin') === ORIGIN_HEADER, 'Allowed origin header mismatch');
      assert(good.headers.get('access-control-allow-credentials') === 'true', 'Missing Allow-Credentials: true');

      const evil = await fetch(`${BASE_URL}/settings`, {
        headers: { Origin: 'https://evil.example' },
      });
      assert(!evil.headers.get('access-control-allow-origin'), 'Evil origin must not receive Allow-Origin');

      const evilPreflight = await fetch(`${BASE_URL}/auth/login`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://evil.example',
          'Access-Control-Request-Method': 'POST',
        },
      });
      assert(
        !evilPreflight.headers.get('access-control-allow-origin'),
        'Evil preflight must not be approved'
      );
    });

    await runCheck('NoSQL injection, regex stability, and prototype pollution rejection', async () => {
      const nosqlLogin = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: { $gt: '' }, password: { $gt: '' } }),
      });
      assert(nosqlLogin.status === 400, `Expected 400 on object email/password, got ${nosqlLogin.status}`);

      const nosqlQuery = await fetch(`${BASE_URL}/users?role[$ne]=ADMIN`, {
        headers: { Cookie: adminCookie },
      });
      assert(nosqlQuery.status === 200 || nosqlQuery.status === 400, 'Unexpected error status on role[$ne]');
      if (nosqlQuery.status === 200) {
        const body = await nosqlQuery.json();
        // Because sanitizer / Zod ignores unknown role[$ne], check it still returned normal shape without crash
        assert(body.success === true, 'Query failed unexpectedly');
      }

      const regexSearch = await fetch(`${BASE_URL}/announcements?search=${encodeURIComponent('.*(')}`);
      assert(regexSearch.status === 200, 'Regex metacharacter search crashed');

      const protoRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"__proto__":{"isAdmin":true},"email":"a@b.com","password":"x"}',
      });
      assert(protoRes.status === 400, `Expected 400 on __proto__ body, got ${protoRes.status}`);

      // Phase 11 query pollution & date-window abuse checks
      const arrSched = await fetch(`${BASE_URL}/prayer-times/schedule?date[]=2026-12-18`);
      const opMonth = await fetch(`${BASE_URL}/prayer-times/schedule/month?year[$gt]=2000`);
      const winAbuse = await fetch(`${BASE_URL}/prayer-times/schedule?date=2095-01-01`);
      const badRamadan = await fetch(`${BASE_URL}/ramadan?hijriYear=1300`);
      assert(arrSched.status === 400, `Expected 400 on date[], got ${arrSched.status}`);
      assert(opMonth.status === 400, `Expected 400 on year[$gt], got ${opMonth.status}`);
      assert(winAbuse.status === 400, `Expected 400 on out-of-window date, got ${winAbuse.status}`);
      assert(badRamadan.status === 400, `Expected 400 on hijriYear=1300, got ${badRamadan.status}`);
    });

    await runCheck('HTTP parameter pollution & Content-Type (415) & Payload size limit (413)', async () => {
      const hppPage = await fetch(`${BASE_URL}/announcements?page=1&page=2`);
      const hppLimitArray = await fetch(`${BASE_URL}/announcements?limit=5&limit=6`);
      const hppBracket = await fetch(`${BASE_URL}/announcements?limit[]=5`);
      assert(hppPage.status === 400, `Expected 400 on ?page=1&page=2, got ${hppPage.status}`);
      assert(hppLimitArray.status === 400, `Expected 400 on ?limit=5&limit=6, got ${hppLimitArray.status}`);
      if (hppBracket.status === 200) {
        const bJson = await hppBracket.json();
        assert(bJson.pagination?.limit <= 50, 'Bracket HPP bypassed safe pagination limit');
      } else {
        assert(hppBracket.status === 400, `Expected 400 or safe 200 on ?limit[]=5, got ${hppBracket.status}`);
      }

      const textPost = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: '{"email":"a@b.com","password":"123"}',
      });
      assert(textPost.status === 415 || textPost.status === 400, `Expected 415/400 on text/plain, got ${textPost.status}`);

      const oversized = 'x'.repeat(15 * 1024);
      const largePost = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.com', password: oversized }),
      });
      assert(largePost.status === 413, `Expected 413 on >10kb payload, got ${largePost.status}`);
    });

    await runCheck('Error response hygiene (malformed JSON, invalid ObjectId, generic 404, no stack in prod)', async () => {
      const badJson = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid_json',
      });
      assert(badJson.status === 400, 'Malformed JSON should return 400');

      const badId = await fetch(`${BASE_URL}/announcements/not-a-valid-id`);
      assert(badId.status === 400, 'Invalid ObjectId should return 400');

      const notFoundRes = await fetch(`${BASE_URL}/non-existent-endpoint-check`);
      const nfJson = await notFoundRes.json();
      assert(notFoundRes.status === 404 && nfJson.message === 'Route not found', 'Clean 404 message mismatch');
      assert(!String(nfJson.message).includes('Express'), 'Framework info leaked in 404');
    });

    await runCheck('Cookie flags and forged/alg-none/expired JWT rejection', async () => {
      const loginRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: memberUser.email, password: memberUser.password }),
      });
      const rawCookie = getSetCookies(loginRes).find((c) => c.startsWith('masjid_token=')) || '';
      assert(/HttpOnly/i.test(rawCookie), 'Cookie missing HttpOnly');
      if (BASE_URL.startsWith('https://')) {
        assert(/Secure/i.test(rawCookie), 'HTTPS cookie missing Secure flag');
      }

      const tampered = await fetch(`${BASE_URL}/auth/me`, {
        headers: { Cookie: 'masjid_token=abc.def.ghi' },
      });
      const wrongSecretToken = jwt.sign({ sub: memberUser._id }, 'wrong_secret_string_1234567890');
      const wrongSecret = await fetch(`${BASE_URL}/auth/me`, {
        headers: { Cookie: `masjid_token=${wrongSecretToken}` },
      });

      const algNoneHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const algNonePayload = Buffer.from(JSON.stringify({ sub: memberUser._id })).toString('base64url');
      const algNone = await fetch(`${BASE_URL}/auth/me`, {
        headers: { Cookie: `masjid_token=${algNoneHeader}.${algNonePayload}.` },
      });

      assert(
        tampered.status === 401 && wrongSecret.status === 401 && algNone.status === 401,
        'Forged/wrong-secret/alg-none JWTs must return 401'
      );

      if (process.env.JWT_SECRET) {
        const expiredToken = jwt.sign(
          { sub: memberUser._id, iat: Math.floor(Date.now() / 1000) - 3600 },
          process.env.JWT_SECRET,
          { expiresIn: '1s' }
        );
        const expiredRes = await fetch(`${BASE_URL}/auth/me`, {
          headers: { Cookie: `masjid_token=${expiredToken}` },
        });
        assert(expiredRes.status === 401, 'Expired JWT must return 401');
      }
    });

    await runCheck('Per-account failed login throttle locks after 5 failures while leaving other users unaffected', async () => {
      const targetEmail = `throttle.${Date.now()}@test.local`;
      for (let i = 0; i < 5; i += 1) {
        const failRes = await fetch(`${BASE_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: targetEmail, password: 'WrongPassword1!' }),
        });
        assert(failRes.status === 401, `Attempt ${i + 1} expected 401, got ${failRes.status}`);
      }

      const sixthRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, password: 'WrongPassword1!' }),
      });
      const sixthJson = await sixthRes.json();
      assert(sixthRes.status === 429 && sixthJson.success === false, `6th attempt expected 429 JSON, got ${sixthRes.status}`);

      // Verify separate valid account still logs in cleanly
      const validOther = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: memberUser.email, password: memberUser.password }),
      });
      assert(validOther.status === 200, 'Throttle on one account must not block another valid account');
    });

    await runCheck('RateLimit headers are sent on rate-limited API responses', async () => {
      const res = await fetch(`${BASE_URL}/prayer-times`);
      assert(
        Boolean(res.headers.get('ratelimit') || res.headers.get('ratelimit-limit')),
        'Expected draft-8 RateLimit headers'
      );
    });

    await runCheck('Production guards: weak secret exits non-zero; valid prod hides /api/dev/* (404) & omits stack traces', async () => {
      const weakProc = await spawnServerAndWait(
        {
          NODE_ENV: 'production',
          JWT_SECRET: 'too_short',
          COOKIE_MODE: 'proxy',
          ALLOW_INSECURE_LOCAL: 'true',
          AUTH_RATE_LIMIT_MAX: '10',
        },
        5058
      );
      if (weakProc.exitCode === null) {
        weakProc.child.kill();
        throw new Error('Server should have refused startup with weak JWT_SECRET in production');
      }
      assert(weakProc.exitCode !== 0, 'Expected non-zero exit code on weak prod secret');

      const prodPort = 5059;
      const prodServer = await spawnServerAndWait(
        {
          NODE_ENV: 'production',
          JWT_SECRET: 'prod_smoke_secret_key_with_more_than_thirty_two_chars_2026',
          COOKIE_MODE: 'proxy',
          ALLOW_INSECURE_LOCAL: 'true',
          CLIENT_URL: 'http://localhost:5173',
          AUTH_RATE_LIMIT_MAX: '10',
        },
        prodPort
      );

      try {
        assert(prodServer.exitCode === null, `Prod local server failed to boot: ${prodServer.stderr}`);
        const devProbe = await fetch(`http://127.0.0.1:${prodPort}/api/dev/rbac/admin-only`);
        assert(devProbe.status === 404, `Expected 404 for /api/dev/* in production, got ${devProbe.status}`);

        const errProbe = await fetch(`http://127.0.0.1:${prodPort}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{bad_json',
        });
        const errBody = await errProbe.json();
        assert(!('stack' in errBody), 'Production error responses must never include stack traces');
        assert(Boolean(devProbe.headers.get('strict-transport-security')), 'Production server must emit HSTS header');
      } finally {
        prodServer.child?.kill('SIGTERM');
      }
    });
  } finally {
    if (adminCookie && createdUserIds.length > 0) {
      for (const id of createdUserIds) {
        await fetch(`${BASE_URL}/users/${id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ isActive: false }),
        }).catch(() => {});
      }
    }
  }

  const passed = checks.filter((c) => c.status === 'PASS').length;
  const skipped = checks.filter((c) => c.status === 'SKIP').length;
  console.log(`\nSecurity Summary: ${passed}/${checks.length} passed (${skipped} skipped)`);

  if (passed + skipped !== checks.length) {
    process.exit(1);
  }
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
