import env from '../config/env.js';
import { DAILY_PRAYER_ORDER, PRAYERS } from '../config/constants.js';
import PrayerTime from '../models/PrayerTime.js';

const toMinutes = (hhmm) => {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

const getCurrentTimeParts = (timeZone) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    isFriday: map.weekday === 'Fri',
    nowMinutes: Number(map.hour) * 60 + Number(map.minute),
  };
};

/**
 * Compute the next upcoming Jamaat prayer in the configured timezone.
 * Excludes Jummah except on Fridays, when it replaces Zuhr.
 * Wraps to tomorrow's Fajr after Isha.
 */
const computeNextPrayer = (prayers, timeZone) => {
  if (!prayers.length) return null;

  const byName = new Map(prayers.map((p) => [p.name, p]));
  const { isFriday, nowMinutes } = getCurrentTimeParts(timeZone);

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
    if (toMinutes(prayer.jamaatTime) > nowMinutes) {
      return { ...prayer, isTomorrow: false };
    }
  }

  const fajr = byName.get(PRAYERS.FAJR) || candidates[0];
  return fajr ? { ...fajr, isTomorrow: true } : null;
};

/**
 * Fetch all 6 prayer times sorted by display order along with computed nextPrayer.
 */
export const getAllPrayerTimes = async () => {
  const prayers = await PrayerTime.find().sort({ order: 1 }).lean();
  const nextPrayer = computeNextPrayer(prayers, env.tz);

  return {
    prayers,
    nextPrayer,
  };
};
