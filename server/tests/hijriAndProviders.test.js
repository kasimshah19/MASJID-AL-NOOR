import http from 'node:http';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import env from '../src/config/env.js';
import { getEventsForHijriDay } from '../src/config/hijriEvents.js';
import {
  computedHijri,
  hijriNow,
  resolveHijri,
  resolveHijriMonthSpan,
} from '../src/lib/hijri.js';
import { toMinutes } from '../src/lib/prayerRules.js';
import PrayerCalcCache from '../src/models/PrayerCalcCache.js';
import { computeAdhanMonth } from '../src/services/prayerCalc/adhan.provider.js';
import {
  clearPrayerCalcMemoryCache,
  getMonth,
} from '../src/services/prayerCalc/prayerCalc.service.js';

const ALADHAN_FIXTURES = JSON.parse(
  readFileSync(new URL('./fixtures/aladhan.sample.json', import.meta.url), 'utf8')
);

// Frozen Umm al-Qura fixture dates verified against Node Intl runtime
const FROZEN_HIJRI_TABLE = [
  { date: '2026-02-18', year: 1447, month: 9, day: 1 },
  { date: '2026-03-20', year: 1447, month: 10, day: 1 },
  { date: '2026-05-27', year: 1447, month: 12, day: 10 },
  { date: '2026-12-18', year: 1448, month: 7, day: 9 },
];

describe('Hijri resolver, events & Maghrib rollover', () => {
  it('matches frozen Intl Umm al-Qura table and applies adjustments & sighting confirmations', () => {
    for (const row of FROZEN_HIJRI_TABLE) {
      const got = computedHijri(row.date);
      assert.equal(got.year, row.year, `${row.date} year`);
      assert.equal(got.month, row.month, `${row.date} month`);
      assert.equal(got.day, row.day, `${row.date} day`);
    }

    // Adjustment +1 shifts start later by 1 day, meaning computed day 1 becomes previous month end unless confirmed
    const unconfirmed = resolveHijri('2026-02-19', { adjustmentDays: 0, confirmations: [] });
    assert.equal(unconfirmed.confirmed, false);
    assert.equal(unconfirmed.month, 9);
    assert.equal(unconfirmed.day, 2);

    // Moon-sighting confirmation overrides computed start cleanly and keeps length 29 or 30
    const confirmedRamadan = resolveHijri('2026-02-19', {
      adjustmentDays: 0,
      confirmations: [
        { hijriYear: 1447, hijriMonth: 9, startsOn: '2026-02-19', source: 'Committee' },
        { hijriYear: 1447, hijriMonth: 10, startsOn: '2026-03-20', source: 'Committee' },
      ],
    });
    assert.equal(confirmedRamadan.confirmed, true);
    assert.equal(confirmedRamadan.day, 1);
    assert.equal(confirmedRamadan.month, 9);
    assert.equal(confirmedRamadan.monthLength, 29);

    const span = resolveHijriMonthSpan(1447, 9, {
      confirmations: [
        { hijriYear: 1447, hijriMonth: 9, startsOn: '2026-02-19', source: 'Committee' },
        { hijriYear: 1447, hijriMonth: 10, startsOn: '2026-03-20', source: 'Committee' },
      ],
    });
    assert.equal(span.startDate, '2026-02-19');
    assert.equal(span.length, 29);

    const eidFitr = resolveHijriMonthSpan(1447, 10, {
      confirmations: [{ hijriYear: 1447, hijriMonth: 10, startsOn: '2026-03-20', source: 'Committee' }],
    });
    assert.equal(eidFitr.startDate, '2026-03-20');
  });

  it('advances live Hijri date after today Maghrib (Rule 9)', () => {
    const beforeMaghrib = new Date('2026-12-18T12:00:00Z'); // 17:30 IST < 17:53
    const afterMaghrib = new Date('2026-12-18T12:30:00Z'); // 18:00 IST >= 17:53

    const hBefore = hijriNow(beforeMaghrib, '17:53', 'Asia/Kolkata');
    const hAfter = hijriNow(afterMaghrib, '17:53', 'Asia/Kolkata');

    assert.equal(hBefore.afterMaghrib, false);
    assert.equal(hAfter.afterMaghrib, true);
    assert.equal(hAfter.day, hBefore.day + 1);
  });

  it('excludes disabled disputed observances from default Hijri events list', () => {
    const shaban15 = getEventsForHijriDay({ month: 8, day: 15 });
    assert.equal(shaban15.some((e) => e.key === 'mid_shaban'), false);
    assert.equal(getEventsForHijriDay({ month: 3, day: 12 }).length, 0);
    assert.equal(getEventsForHijriDay({ month: 7, day: 27 }).length, 0);

    const eidEvents = getEventsForHijriDay({ month: 10, day: 1 });
    assert.ok(eidEvents.some((e) => e.key === 'eid_fitr'));

    const whiteDay = getEventsForHijriDay({ month: 4, day: 14, weekdayIndex: 1 });
    assert.ok(whiteDay.some((e) => e.key === 'white_days'));
    assert.ok(whiteDay.some((e) => e.key === 'monday_thursday_fast'));
  });
});

describe('Aladhan mock HTTP provider, fallback, single-flight & fixture accuracy', () => {
  it('matches committed Aladhan sample fixtures within <= 3 minutes using local adhan fallback', () => {
    for (const fixture of ALADHAN_FIXTURES) {
      const local = computeAdhanMonth({
        latitude: 21.32,
        longitude: 74.57,
        timezone: 'Asia/Kolkata',
        calcMethod: 1,
        school: 1,
        year: fixture.year,
        month: fixture.month,
      });
      const day = local.days.find((d) => d.date === fixture.date);
      assert.ok(day, `Missing adhan day ${fixture.date}`);
      for (const field of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) {
        const diff = Math.abs(toMinutes(day[field]) - toMinutes(fixture.timings[field]));
        assert.ok(
          diff <= 3,
          `${fixture.date} ${field}: adhan ${day[field]} vs fixture ${fixture.timings[field]} (diff=${diff}m)`
        );
      }
    }
  });

  it('coalesces 10 parallel requests into 1 upstream call, hits cache, and falls back on malformed/timeout responses', async () => {
    // Stub PrayerCalcCache.findOne / findOneAndUpdate in memory for pure no-DB unit test
    const origFindOne = PrayerCalcCache.findOne;
    const origFindAndUpdate = PrayerCalcCache.findOneAndUpdate;
    const origBaseUrl = env.aladhanBaseUrl;

    let mode = 'ok';
    let upstreamCount = 0;

    const server = http.createServer((req, res) => {
      upstreamCount += 1;
      if (mode === 'malformed') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ data: [{ bad: true }] }));
        return;
      }
      if (mode === 'timeout') {
        setTimeout(() => {
          if (!res.writableEnded) {
            res.writeHead(504);
            res.end();
          }
        }, 350);
        return;
      }

      const match = req.url.match(/\/calendar\/(\d+)\/(\d+)/);
      const y = Number(match?.[1] || 2026);
      const m = Number(match?.[2] || 12);
      const local = computeAdhanMonth({
        latitude: 21.32,
        longitude: 74.57,
        timezone: 'Asia/Kolkata',
        calcMethod: 1,
        school: 1,
        year: y,
        month: m,
      });

      const data = local.days.map((d) => {
        const [yy, mm, dd] = d.date.split('-');
        return {
          date: { gregorian: { date: `${dd}-${mm}-${yy}` } },
          timings: {
            Fajr: `${d.fajr} (IST)`,
            Sunrise: `${d.sunrise} (IST)`,
            Dhuhr: `${d.dhuhr} (IST)`,
            Asr: `${d.asr} (IST)`,
            Maghrib: `${d.maghrib} (IST)`,
            Isha: `${d.isha} (IST)`,
          },
        };
      });

      setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ data }));
      }, 30);
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const mockBaseUrl = `http://127.0.0.1:${port}`;

    PrayerCalcCache.findOne = () => ({ lean: async () => null });
    PrayerCalcCache.findOneAndUpdate = async () => null;
    clearPrayerCalcMemoryCache();

    const baseSettings = {
      latitude: 21.32,
      longitude: 74.57,
      timezone: 'Asia/Kolkata',
      calcMethod: 1,
      school: 1,
    };

    try {
      // 1. 10 parallel requests coalesce into exactly 1 upstream Aladhan request
      const parallelResults = await Promise.all(
        Array.from({ length: 10 }, () =>
          getMonth(baseSettings, 2026, 12, {
            enforceWindow: false,
            baseUrl: mockBaseUrl,
            timeoutMs: 1000,
          })
        )
      );
      assert.equal(upstreamCount, 1);
      assert.equal(parallelResults[0].source, 'aladhan');
      assert.equal(parallelResults[0].days.length, 31);

      // 2. Subsequent memory cache hit makes zero upstream calls
      const cachedRes = await getMonth(baseSettings, 2026, 12, {
        enforceWindow: false,
        baseUrl: mockBaseUrl,
      });
      assert.equal(upstreamCount, 1);
      assert.equal(cachedRes.source, 'aladhan');

      // 3. Malformed response falls back cleanly to local adhan-local
      clearPrayerCalcMemoryCache();
      mode = 'malformed';
      const malformedRes = await getMonth(baseSettings, 2026, 11, {
        enforceWindow: false,
        baseUrl: mockBaseUrl,
        timeoutMs: 500,
      });
      assert.equal(malformedRes.source, 'adhan-local');
      assert.equal(malformedRes.days.length, 30);

      // 4. Timeout falls back cleanly to local adhan-local
      clearPrayerCalcMemoryCache();
      mode = 'timeout';
      const timeoutRes = await getMonth(baseSettings, 2026, 10, {
        enforceWindow: false,
        baseUrl: mockBaseUrl,
        timeoutMs: 60,
      });
      assert.equal(timeoutRes.source, 'adhan-local');
      assert.equal(timeoutRes.days.length, 31);
      assert.ok(origBaseUrl.startsWith('http'));
    } finally {
      clearPrayerCalcMemoryCache();
      PrayerCalcCache.findOne = origFindOne;
      PrayerCalcCache.findOneAndUpdate = origFindAndUpdate;
      server.close();
    }
  });
});
