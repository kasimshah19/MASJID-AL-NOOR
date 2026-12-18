import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB, { closeDB } from '../src/config/db.js';
import Announcement from '../src/models/Announcement.js';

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

const extractCookie = (res) => {
  const list =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie')]
        : [];
  for (const h of list) {
    const first = h.split(';')[0]?.trim();
    if (first?.startsWith('masjid_token=')) return first;
  }
  return '';
};

const main = async () => {
  console.log(`\nRunning Phase 11 Masjid TV display smoke tests against ${BASE_URL}\n`);
  const stamp = Date.now();
  let adminCookie = '';
  const createdIds = [];

  try {
    const login = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD }),
    });
    assert(login.status === 200, 'Admin login failed');
    adminCookie = extractCookie(login);

    // Create 1 pinned and 1 soft-deleted announcement
    const pinnedRes = await fetch(`${BASE_URL}/announcements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        title: `TV Pinned Notice ${stamp}`,
        content: 'Important announcement visible on TV first.',
        category: 'NOTICE',
        isPinned: true,
      }),
    });
    const pinnedJson = await pinnedRes.json();
    createdIds.push(pinnedJson.data._id);

    const deletedRes = await fetch(`${BASE_URL}/announcements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        title: `TV Deleted Hidden ${stamp}`,
        content: 'Should not appear on /api/display/tv after deletion.',
        category: 'UPDATE',
      }),
    });
    const deletedJson = await deletedRes.json();
    createdIds.push(deletedJson.data._id);

    await fetch(`${BASE_URL}/announcements/${deletedJson.data._id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });

    await runCheck('GET /display/tv returns compact safe payload (< 20 KB), pinned first, excludes soft-deleted, 304 ETag', async () => {
      const res1 = await fetch(`${BASE_URL}/display/tv`);
      assert(res1.status === 200, `Expected 200, got ${res1.status}`);
      const text = await res1.text();
      assert(Buffer.byteLength(text, 'utf8') < 20 * 1024, 'TV payload must stay < 20 KB');

      const parsed = JSON.parse(text);
      const d = parsed.data;
      assert(d.masjid?.name && d.today?.prayers && d.nextPrayer && d.hijri, 'Missing required TV blocks');
      assert(!text.includes('@') && !text.includes('author'), 'TV payload must expose zero emails or author IDs');

      const titles = (d.announcements || []).map((a) => a.title);
      assert(titles[0] === `TV Pinned Notice ${stamp}`, 'Pinned announcement must appear first');
      assert(!titles.includes(`TV Deleted Hidden ${stamp}`), 'Soft-deleted announcement leaked to TV');

      const etag = res1.headers.get('etag');
      assert(Boolean(etag), 'Missing ETag header');
      assert(res1.headers.get('cache-control')?.includes('no-cache'), 'Expected Cache-Control: no-cache');

      const res2 = await fetch(`${BASE_URL}/display/tv`, {
        headers: { 'If-None-Match': etag },
      });
      assert(res2.status === 304, `Expected 304 with If-None-Match, got ${res2.status}`);
    });

    await runCheck('120 rapid TV polls stay well under the 300/15m public read limiter ceiling', async () => {
      const results = [];
      for (let i = 0; i < 120; i += 1) {
        const r = await fetch(`${BASE_URL}/display/tv`);
        results.push(r.status);
      }
      assert(results.every((s) => s === 200), 'Expected 200 for all 120 polls under public limiter');
    });
  } finally {
    if (createdIds.length > 0) {
      await connectDB();
      await Announcement.hardDeleteByIds(
        createdIds.map((id) => new mongoose.Types.ObjectId(id))
      );
      await closeDB();
    }
  }

  const failed = checks.filter((c) => !c.passed);
  console.log(`\nTV Display Summary: ${checks.length - failed.length}/${checks.length} passed`);
  process.exit(failed.length > 0 ? 1 : 0);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
