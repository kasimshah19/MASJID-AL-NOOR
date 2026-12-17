import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getNextPrayer, getTodayInfo } from '../src/utils/prayerSchedule.js';

const SAMPLE_PRAYERS = [
  { name: 'FAJR', azaanTime: '05:15', jamaatTime: '05:45', order: 1 },
  { name: 'ZUHR', azaanTime: '13:00', jamaatTime: '13:30', order: 2 },
  { name: 'ASR', azaanTime: '16:45', jamaatTime: '17:15', order: 3 },
  { name: 'MAGHRIB', azaanTime: '18:30', jamaatTime: '18:35', order: 4 },
  { name: 'ISHA', azaanTime: '20:00', jamaatTime: '20:30', order: 5 },
  { name: 'JUMMAH', azaanTime: '13:00', jamaatTime: '13:30', order: 6 },
];

const TZ = 'Asia/Kolkata';

// Helper: convert IST wall time to UTC Date (IST = UTC + 05:30)
const istDate = (isoWithoutOffset) => new Date(`${isoWithoutOffset}+05:30`);

describe('prayerSchedule.getNextPrayer', () => {
  it('returns FAJR today before Fajr jamaat', () => {
    // 2026-12-17 is a Thursday
    const now = istDate('2026-12-17T04:30:00');
    const next = getNextPrayer(SAMPLE_PRAYERS, now, TZ);

    assert.equal(next.name, 'FAJR');
    assert.equal(next.isTomorrow, false);
    assert.equal(next.secondsUntil, 75 * 60);
  });

  it('returns ASR between Zuhr and Asr on a non-Friday', () => {
    const now = istDate('2026-12-17T15:00:00');
    const next = getNextPrayer(SAMPLE_PRAYERS, now, TZ);

    assert.equal(next.name, 'ASR');
    assert.equal(next.isTomorrow, false);
    assert.equal(next.secondsUntil, (2 * 60 + 15) * 60);
  });

  it('treats exact jamaat time as passed and advances to the following prayer', () => {
    const now = istDate('2026-12-17T13:30:00');
    const next = getNextPrayer(SAMPLE_PRAYERS, now, TZ);

    assert.equal(next.name, 'ASR');
    assert.equal(next.isTomorrow, false);
  });

  it('wraps to tomorrow FAJR after Isha with accurate midnight-crossing secondsUntil', () => {
    const now = istDate('2026-12-17T23:59:30');
    const next = getNextPrayer(SAMPLE_PRAYERS, now, TZ);

    assert.equal(next.name, 'FAJR');
    assert.equal(next.isTomorrow, true);
    // 30s until midnight + 5h 45m (20700s)
    assert.equal(next.secondsUntil, 20730);
  });

  it('returns JUMMAH instead of ZUHR on Friday midday and never on non-Friday', () => {
    // 2026-12-18 is a Friday
    const fridayMorning = istDate('2026-12-18T12:00:00');
    const fridayNext = getNextPrayer(SAMPLE_PRAYERS, fridayMorning, TZ);
    assert.equal(fridayNext.name, 'JUMMAH');
    assert.equal(fridayNext.isTomorrow, false);

    // 2026-12-17 is a Thursday
    const thursdayMorning = istDate('2026-12-17T12:00:00');
    const thursdayNext = getNextPrayer(SAMPLE_PRAYERS, thursdayMorning, TZ);
    assert.equal(thursdayNext.name, 'ZUHR');
    assert.equal(thursdayNext.isTomorrow, false);
  });

  it('handles UTC date that is already the next day (Friday) in Asia/Kolkata', () => {
    // 2026-12-17T19:00:00Z is still Thursday in UTC, but 2026-12-18T00:30:00 (Friday) in IST
    const utcThursdayNight = new Date('2026-12-17T19:00:00Z');
    const info = getTodayInfo(utcThursdayNight, TZ);

    assert.equal(info.dateISO, '2026-12-18');
    assert.equal(info.isFriday, true);

    const next = getNextPrayer(SAMPLE_PRAYERS, utcThursdayNight, TZ);
    assert.equal(next.name, 'FAJR');
    assert.equal(next.isTomorrow, false);
    assert.equal(next.secondsUntil, (5 * 60 + 15) * 60);
  });
});
