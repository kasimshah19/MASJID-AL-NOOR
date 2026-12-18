import crypto from 'node:crypto';
import env from '../../config/env.js';
import {
  DEFAULT_PRAYER_COORDS,
  SCHEDULE_WINDOW_MONTHS,
} from '../../config/constants.js';
import PrayerCalcCache from '../../models/PrayerCalcCache.js';
import ApiError from '../../utils/ApiError.js';
import { getTodayInfo } from '../../utils/prayerSchedule.js';
import { computeAdhanMonth } from './adhan.provider.js';
import { fetchAladhanMonth } from './aladhan.provider.js';

const MAX_MEMORY_CACHE_ENTRIES = 120;
const memoryCache = new Map();
const inFlightRequests = new Map();

export const computeCalcParamsHash = (settings = {}) => {
  const canonical = {
    latitude: Number(settings.latitude ?? DEFAULT_PRAYER_COORDS.LATITUDE),
    longitude: Number(settings.longitude ?? DEFAULT_PRAYER_COORDS.LONGITUDE),
    timezone: String(settings.timezone || DEFAULT_PRAYER_COORDS.TIMEZONE),
    calcMethod: Number(settings.calcMethod ?? 1),
    school: Number(settings.school ?? 1),
  };

  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
};

const monthIndex = (year, month) => year * 12 + (month - 1);

export const assertMonthWithinWindow = (year, month, timeZone = env.tz) => {
  const { dateISO } = getTodayInfo(new Date(), timeZone);
  const [curYear, curMonth] = dateISO.split('-').map(Number);
  const currentIdx = monthIndex(curYear, curMonth);
  const targetIdx = monthIndex(Number(year), Number(month));

  if (
    targetIdx < currentIdx - SCHEDULE_WINDOW_MONTHS.PAST ||
    targetIdx > currentIdx + SCHEDULE_WINDOW_MONTHS.FUTURE
  ) {
    throw ApiError.badRequest(
      `Requested month must be within ${SCHEDULE_WINDOW_MONTHS.PAST} months past and ${SCHEDULE_WINDOW_MONTHS.FUTURE} months ahead`
    );
  }
};

export const assertDateWithinWindow = (dateISO, timeZone = env.tz) => {
  const [year, month] = dateISO.split('-').map(Number);
  assertMonthWithinWindow(year, month, timeZone);
};

const setMemoryEntry = (key, value) => {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, value);
};

export const clearPrayerCalcMemoryCache = () => {
  memoryCache.clear();
};

/**
 * Resolve calculated monthly timings with memory cache, DB cache, single-flight coalescing,
 * Aladhan upstream call, and pure local `adhan` fallback.
 */
export const getMonth = async (
  settings,
  year,
  month,
  { enforceWindow = true, baseUrl, timeoutMs } = {}
) => {
  const y = Number(year);
  const m = Number(month);
  const timezone = settings?.timezone || env.tz;

  if (enforceWindow) {
    assertMonthWithinWindow(y, m, timezone);
  }

  const paramsHash = computeCalcParamsHash(settings);
  const cacheKey = `${paramsHash}:${y}:${m}`;

  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey);
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const promise = (async () => {
    try {
      const dbCached = await PrayerCalcCache.findOne({
        paramsHash,
        year: y,
        month: m,
      }).lean();

      if (dbCached && Array.isArray(dbCached.days) && dbCached.days.length > 0) {
        const result = {
          year: y,
          month: m,
          source: dbCached.source,
          days: dbCached.days,
        };
        setMemoryEntry(cacheKey, result);
        return result;
      }

      const calcParams = {
        latitude: Number(settings?.latitude ?? DEFAULT_PRAYER_COORDS.LATITUDE),
        longitude: Number(settings?.longitude ?? DEFAULT_PRAYER_COORDS.LONGITUDE),
        timezone,
        calcMethod: Number(settings?.calcMethod ?? 1),
        school: Number(settings?.school ?? 1),
        year: y,
        month: m,
      };

      let calculated;
      try {
        calculated = await fetchAladhanMonth(calcParams, { baseUrl, timeoutMs });
      } catch {
        try {
          calculated = computeAdhanMonth(calcParams);
        } catch {
          throw ApiError.serviceUnavailable(
            'Prayer calculation service is temporarily unavailable'
          );
        }
      }

      const result = {
        year: y,
        month: m,
        source: calculated.source,
        days: calculated.days,
      };

      await PrayerCalcCache.findOneAndUpdate(
        { paramsHash, year: y, month: m },
        {
          $setOnInsert: {
            paramsHash,
            year: y,
            month: m,
            days: result.days,
            source: result.source,
            fetchedAt: new Date(),
          },
        },
        { upsert: true }
      ).catch(() => {});

      setMemoryEntry(cacheKey, result);
      return result;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, promise);
  return promise;
};

/**
 * Resolve calculated timings for a single YYYY-MM-DD date.
 */
export const getDayCalc = async (settings, dateISO, options = {}) => {
  const [year, month] = dateISO.split('-').map(Number);
  const monthResult = await getMonth(settings, year, month, options);
  const day = monthResult.days.find((d) => d.date === dateISO);
  if (!day) {
    throw ApiError.serviceUnavailable('Calculated prayer timings unavailable for this date');
  }

  return {
    ...day,
    sunset: day.maghrib,
    source: monthResult.source,
  };
};

/**
 * Best-effort startup warm-up for the current and next month (no cron jobs needed).
 */
export const warmPrayerCalcCache = async (settings) => {
  try {
    const timezone = settings?.timezone || env.tz;
    const { dateISO } = getTodayInfo(new Date(), timezone);
    const [curYear, curMonth] = dateISO.split('-').map(Number);
    const nextMonth = curMonth === 12 ? 1 : curMonth + 1;
    const nextYear = curMonth === 12 ? curYear + 1 : curYear;

    await Promise.allSettled([
      getMonth(settings, curYear, curMonth, { enforceWindow: false }),
      getMonth(settings, nextYear, nextMonth, { enforceWindow: false }),
    ]);
  } catch {
    // Non-fatal warm-up
  }
};
