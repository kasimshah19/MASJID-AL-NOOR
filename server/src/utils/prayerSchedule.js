import { DAILY_PRAYER_ORDER, PRAYERS } from '../config/constants.js';
import { addDaysISO } from '../lib/hijri.js';

const SECONDS_PER_DAY = 24 * 3600;

const toMinutes = (hhmm) => {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

const toSeconds = (hhmm) => toMinutes(hhmm) * 60;

const getTimeZoneParts = (now, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    weekday: map.weekday,
    isFriday: map.weekday === 'Fri',
    dateISO: `${map.year}-${map.month}-${map.day}`,
    nowSeconds:
      Number(map.hour) * 3600 + Number(map.minute) * 60 + Number(map.second),
  };
};

/**
 * Return weekday, Friday flag, and local YYYY-MM-DD date string for a timezone.
 */
export const getTodayInfo = (now = new Date(), timeZone = 'Asia/Kolkata') => {
  const { weekday, isFriday, dateISO } = getTimeZoneParts(now, timeZone);
  return { weekday, isFriday, dateISO };
};

/**
 * Compute the UTC Date instant corresponding to 00:00:00.000 of the current
 * calendar day in the given IANA timezone.
 */
export const getStartOfTodayInTimeZone = (
  now = new Date(),
  timeZone = 'Asia/Kolkata'
) => {
  const { dateISO } = getTimeZoneParts(now, timeZone);
  const [year, month, day] = dateISO.split('-').map(Number);
  const targetMidnightUtc = Date.UTC(year, month - 1, day, 0, 0, 0, 0);

  const getWallClockUtcMs = (date) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return Date.UTC(
      Number(map.year),
      Number(map.month) - 1,
      Number(map.day),
      Number(map.hour),
      Number(map.minute),
      Number(map.second),
      0
    );
  };

  let guess = targetMidnightUtc;
  for (let i = 0; i < 2; i += 1) {
    const wallMs = getWallClockUtcMs(new Date(guess));
    guess -= wallMs - targetMidnightUtc;
  }

  return new Date(guess);
};

/**
 * Pure computation of the next upcoming Jamaat prayer in the configured timezone.
 * - Accepts either a flat `prayers` array (Phase 5 compatibility) OR `resolveForDate(dateISO)` callback
 *   so post-Isha wrap uses TOMORROW's resolved Fajr timing accurately.
 * - Replaces ZUHR with JUMMAH on Fridays.
 * - Exact Jamaat time (jamaatSeconds <= nowSeconds) counts as passed.
 */
export const getNextPrayer = (
  prayersOrResolver,
  now = new Date(),
  timeZone = 'Asia/Kolkata',
  resolveForDate = null
) => {
  const { dateISO, isFriday, nowSeconds } = getTimeZoneParts(now, timeZone);

  const resolverFn =
    typeof prayersOrResolver === 'function' ? prayersOrResolver : resolveForDate;

  const todayPrayers =
    typeof prayersOrResolver === 'function'
      ? prayersOrResolver(dateISO)
      : prayersOrResolver;

  if (!Array.isArray(todayPrayers) || todayPrayers.length === 0) {
    return null;
  }

  const byName = new Map(todayPrayers.map((p) => [p.name, p]));

  const scheduleNames = DAILY_PRAYER_ORDER.map((name) => {
    if (isFriday && name === PRAYERS.ZUHR && byName.has(PRAYERS.JUMMAH)) {
      return PRAYERS.JUMMAH;
    }
    return name;
  });

  const candidates = scheduleNames
    .map((name) => byName.get(name))
    .filter(Boolean);

  for (const prayer of candidates) {
    const jamaatSeconds = toSeconds(prayer.jamaatTime);
    if (jamaatSeconds > nowSeconds) {
      return {
        name: prayer.name,
        azaanTime: prayer.azaanTime,
        jamaatTime: prayer.jamaatTime,
        isTomorrow: false,
        secondsUntil: jamaatSeconds - nowSeconds,
      };
    }
  }

  let tomorrowFajr = null;
  if (typeof resolverFn === 'function') {
    const tomorrowISO = addDaysISO(dateISO, 1);
    const tomorrowPrayers = resolverFn(tomorrowISO);
    if (Array.isArray(tomorrowPrayers)) {
      tomorrowFajr =
        tomorrowPrayers.find((p) => p.name === PRAYERS.FAJR) || tomorrowPrayers[0];
    }
  }

  const fajr = tomorrowFajr || byName.get(PRAYERS.FAJR) || candidates[0];
  if (!fajr) return null;

  return {
    name: fajr.name,
    azaanTime: fajr.azaanTime,
    jamaatTime: fajr.jamaatTime,
    isTomorrow: true,
    secondsUntil: SECONDS_PER_DAY - nowSeconds + toSeconds(fajr.jamaatTime),
  };
};
