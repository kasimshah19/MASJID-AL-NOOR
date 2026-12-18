import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PRAYER_COORDS,
  JAMAAT_RULE_TYPES,
  PRAYER_MODES,
  PRAYERS,
} from '../src/config/constants.js';
import { computeVerificationFingerprint } from '../src/models/PrayerSettings.js';
import { resolveDay } from '../src/lib/prayerResolver.js';
import {
  roundMinutesUp,
  roundSecondsFractionDown,
  roundSecondsFractionUp,
  validateDay,
  validateEidSession,
} from '../src/lib/prayerRules.js';
import { parseAladhanTime } from '../src/services/prayerCalc/aladhan.provider.js';
import { getNextPrayer } from '../src/utils/prayerSchedule.js';
import { prayerSettingsPatchSchema } from '../src/validators/prayerSettings.validator.js';

const CALC_SAMPLE = {
  date: '2026-12-18',
  fajr: '05:43',
  sunrise: '07:02',
  dhuhr: '12:28',
  asr: '16:17',
  maghrib: '17:53',
  sunset: '17:53',
  isha: '19:12',
  source: 'aladhan',
};

const MANUAL_SAMPLE = [
  { name: PRAYERS.FAJR, azaanTime: '05:50', jamaatTime: '06:15', order: 1 },
  { name: PRAYERS.ZUHR, azaanTime: '13:00', jamaatTime: '13:30', order: 2 },
  { name: PRAYERS.ASR, azaanTime: '16:30', jamaatTime: '17:00', order: 3 },
  { name: PRAYERS.MAGHRIB, azaanTime: '17:55', jamaatTime: '18:00', order: 4 },
  { name: PRAYERS.ISHA, azaanTime: '19:30', jamaatTime: '20:00', order: 5 },
  { name: PRAYERS.JUMMAH, azaanTime: '13:00', khutbahTime: '13:15', jamaatTime: '13:30', order: 6 },
];

describe('Phase 11 prayer rules, directional rounding & resolver', () => {
  it('parses Aladhan strings cleanly and rejects malformed strings', () => {
    assert.equal(parseAladhanTime('05:21 (IST)'), '05:21');
    assert.equal(parseAladhanTime('18:05 (+05:30)'), '18:05');
    assert.equal(parseAladhanTime('25:99'), null);
    assert.equal(parseAladhanTime('invalid'), null);
  });

  it('applies directional rounding (Rule 6) and Jamaat step rounding accurately', () => {
    assert.equal(roundSecondsFractionUp(5, 21, 1), '05:22');
    assert.equal(roundSecondsFractionUp(5, 21, 0), '05:21');
    assert.equal(roundSecondsFractionDown(7, 2, 59), '07:02');
    assert.equal(roundMinutesUp(5 * 60 + 21, 5), 5 * 60 + 25);
    assert.equal(roundMinutesUp(5 * 60 + 25, 5), 5 * 60 + 25);
    assert.equal(roundMinutesUp(5 * 60 + 21, 10), 5 * 60 + 30);
  });

  it('resolves priority override > rule > calculated > manual and replaces Zuhr with Jumuah on Friday', () => {
    const settings = {
      mode: PRAYER_MODES.AUTO,
      azaanOffsets: { FAJR: 5, ZUHR: 2, ASR: 0, MAGHRIB: 1, ISHA: 0 },
      jamaatRules: {
        FAJR: { type: JAMAAT_RULE_TYPES.OFFSET, offsetMinutes: 20, roundUpTo: 5 },
        ZUHR: { type: JAMAAT_RULE_TYPES.FIXED, fixedTime: '13:30' },
        ASR: { type: JAMAAT_RULE_TYPES.OFFSET, offsetMinutes: 15, roundUpTo: 5 },
        MAGHRIB: { type: JAMAAT_RULE_TYPES.OFFSET, offsetMinutes: 3, roundUpTo: 1 },
        ISHA: { type: JAMAAT_RULE_TYPES.FIXED, fixedTime: '20:15' },
      },
      ramadan: { sehriPrecautionMinutes: 2, iftarOffsetMinutes: 1 },
      forbiddenWindows: { sunriseMinutes: 15, zawalMinutes: 10, sunsetMinutes: 20 },
    };

    // 2026-12-18 is a Friday
    const resolved = resolveDay('2026-12-18', {
      settings,
      calcDay: CALC_SAMPLE,
      manualPrayers: MANUAL_SAMPLE,
      overrides: [
        {
          prayer: PRAYERS.ASR,
          dateFrom: '2026-12-18',
          dateTo: '2026-12-19',
          jamaatTime: '17:10',
          reason: 'Special lecture',
        },
      ],
    });

    assert.equal(resolved.isFriday, true);
    const fajr = resolved.prayers.find((p) => p.name === PRAYERS.FAJR);
    assert.equal(fajr.azaanTime, '05:48'); // 05:43 + 5m
    assert.equal(fajr.jamaatTime, '06:10'); // 05:48 + 20m = 06:08 -> roundUp 5 = 06:10
    assert.equal(fajr.source, 'calculated');

    // Friday swaps ZUHR with JUMMAH
    assert.equal(resolved.prayers.some((p) => p.name === PRAYERS.ZUHR), false);
    assert.equal(resolved.prayers.some((p) => p.name === PRAYERS.JUMMAH), true);
    assert.equal(resolved.jummahSessions.length, 1);

    const asr = resolved.prayers.find((p) => p.name === PRAYERS.ASR);
    assert.equal(asr.jamaatTime, '17:10');
    assert.equal(asr.overridden, true);
    assert.equal(asr.source, 'override');

    assert.equal(resolved.sehriEnd, '05:41'); // 05:43 - 2m
    assert.equal(resolved.iftar, '17:54'); // 17:53 + 1m
  });

  it('computes nextPrayer wrapping to tomorrow resolved Fajr after Isha', () => {
    const todayList = MANUAL_SAMPLE;
    const tomorrowList = MANUAL_SAMPLE.map((p) =>
      p.name === PRAYERS.FAJR ? { ...p, azaanTime: '06:02', jamaatTime: '06:22' } : p
    );
    const now = new Date('2026-12-18T17:00:00Z'); // 22:30 IST (after Isha)
    const next = getNextPrayer(todayList, now, 'Asia/Kolkata', () => tomorrowList);
    assert.equal(next.name, PRAYERS.FAJR);
    assert.equal(next.isTomorrow, true);
    assert.equal(next.jamaatTime, '06:22');
    assert.equal(next.azaanTime, '06:02');
  });

  it('enforces Islamic correctness Rules 1-5 errors & warnings and rejects negative azaan offsets', () => {
    const negOffset = prayerSettingsPatchSchema.safeParse({ azaanOffsets: { FAJR: -2 } });
    assert.equal(negOffset.success, false);

    // Azaan before calc start + Fajr jamaat >= sunrise + Jumuah before Dhuhr + Asr warning
    const invalidPrayers = [
      { name: PRAYERS.FAJR, azaanTime: '05:30', jamaatTime: '07:05' }, // before 05:43 & >= 07:02 sunrise
      { name: PRAYERS.ZUHR, azaanTime: '12:30', jamaatTime: '16:25' }, // >= Asr azaan
      { name: PRAYERS.ASR, azaanTime: '16:20', jamaatTime: '17:40' }, // inside 20m pre-sunset warning (17:53)
      { name: PRAYERS.MAGHRIB, azaanTime: '17:53', jamaatTime: '17:58' },
      { name: PRAYERS.ISHA, azaanTime: '19:15', jamaatTime: '20:00' },
    ];
    const invalidJummah = [
      { label: 'Jumuah', azaanTime: '12:15', khutbahTime: '12:20', jamaatTime: '12:30' }, // < 12:28 Dhuhr
    ];

    const nonFridayCheck = validateDay({
      date: '2026-12-17',
      prayers: invalidPrayers,
      jummahSessions: [],
      calcDay: CALC_SAMPLE,
      forbiddenWindows: { sunsetMinutes: 20 },
      isFriday: false,
    });

    assert.ok(nonFridayCheck.errors.some((e) => e.field === 'FAJR.azaanTime'));
    assert.ok(nonFridayCheck.errors.some((e) => e.field === 'FAJR.jamaatTime'));
    assert.ok(nonFridayCheck.errors.some((e) => e.field === 'ZUHR.jamaatTime'));
    assert.ok(nonFridayCheck.warnings.some((w) => w.field === 'ASR.jamaatTime'));

    const fridayCheck = validateDay({
      date: '2026-12-18',
      prayers: invalidPrayers,
      jummahSessions: invalidJummah,
      calcDay: CALC_SAMPLE,
      forbiddenWindows: { sunsetMinutes: 20 },
      isFriday: true,
    });
    assert.ok(fridayCheck.errors.some((e) => e.field === 'JUMMAH.azaanTime'));

    // Rule 5 Eid bounds
    const tooEarlyEid = validateEidSession({
      time: '07:10',
      calcDay: CALC_SAMPLE,
      sunriseWindowMinutes: 15,
    });
    assert.equal(tooEarlyEid.valid, false);
    const tooLateEid = validateEidSession({
      time: '12:30',
      calcDay: CALC_SAMPLE,
      sunriseWindowMinutes: 15,
    });
    assert.equal(tooLateEid.valid, false);
    const validEid = validateEidSession({
      time: '07:30',
      calcDay: CALC_SAMPLE,
      sunriseWindowMinutes: 15,
    });
    assert.equal(validEid.valid, true);
  });

  it('invalidates verification fingerprint when any calculation-sensitive field changes', () => {
    const base = {
      latitude: DEFAULT_PRAYER_COORDS.LATITUDE,
      longitude: DEFAULT_PRAYER_COORDS.LONGITUDE,
      timezone: DEFAULT_PRAYER_COORDS.TIMEZONE,
      calcMethod: 1,
      school: 1,
      azaanOffsets: { FAJR: 0, ZUHR: 0, ASR: 0, MAGHRIB: 0, ISHA: 0 },
      forbiddenWindows: { sunriseMinutes: 15, zawalMinutes: 10, sunsetMinutes: 20 },
      ramadan: { sehriPrecautionMinutes: 0, iftarOffsetMinutes: 0 },
    };
    const fp0 = computeVerificationFingerprint(base);
    assert.notEqual(computeVerificationFingerprint({ ...base, latitude: 21.33 }), fp0);
    assert.notEqual(computeVerificationFingerprint({ ...base, longitude: 74.58 }), fp0);
    assert.notEqual(computeVerificationFingerprint({ ...base, timezone: 'UTC' }), fp0);
    assert.notEqual(computeVerificationFingerprint({ ...base, calcMethod: 3 }), fp0);
    assert.notEqual(computeVerificationFingerprint({ ...base, school: 0 }), fp0);
    assert.notEqual(
      computeVerificationFingerprint({
        ...base,
        azaanOffsets: { ...base.azaanOffsets, FAJR: 2 },
      }),
      fp0
    );
    assert.notEqual(
      computeVerificationFingerprint({
        ...base,
        forbiddenWindows: { ...base.forbiddenWindows, sunsetMinutes: 25 },
      }),
      fp0
    );
    assert.notEqual(
      computeVerificationFingerprint({
        ...base,
        ramadan: { ...base.ramadan, sehriPrecautionMinutes: 5 },
      }),
      fp0
    );
    assert.notEqual(
      computeVerificationFingerprint({
        ...base,
        ramadan: { ...base.ramadan, iftarOffsetMinutes: 2 },
      }),
      fp0
    );
  });
});
