import env from '../../config/env.js';
import {
  ASR_SCHOOL_IDS,
  CALC_METHOD_IDS,
  TIME_24H_REGEX,
} from '../../config/constants.js';
import { isValidIanaTimeZone } from '../../models/PrayerSettings.js';
import { toMinutes } from '../../lib/prayerRules.js';

/**
 * Parse Aladhan formatted time string like "05:21 (IST)" into "HH:mm".
 */
export const parseAladhanTime = (raw) => {
  if (typeof raw !== 'string') return null;
  const match = raw.trim().match(/^([01]\d|2[0-3]):([0-5]\d)/);
  if (!match) return null;
  const hhmm = `${match[1]}:${match[2]}`;
  return TIME_24H_REGEX.test(hhmm) ? hhmm : null;
};

const parseGregorianDDMMYYYY = (raw) => {
  if (typeof raw !== 'string') return null;
  const match = raw.trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) return null;
  return `${match[3]}-${match[2]}-${match[1]}`;
};

const isStrictlyChronologicalDay = (day) => {
  const f = toMinutes(day.fajr);
  const s = toMinutes(day.sunrise);
  const d = toMinutes(day.dhuhr);
  const a = toMinutes(day.asr);
  const m = toMinutes(day.maghrib);
  const i = toMinutes(day.isha);

  if ([f, s, d, a, m, i].some((v) => v === null)) return false;
  return f < s && s < d && d < a && a < m && m < i;
};

const fetchWithTimeout = async (url, timeoutMs) => {
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`Aladhan responded with status ${response.status}`);
  }
  return response.json();
};

/**
 * Fetch and sanity-validate a monthly prayer calendar from Aladhan.
 * Outbound URL always uses config `aladhanBaseUrl` with validated numeric params (no SSRF).
 * Retries once on transient failure before throwing.
 */
export const fetchAladhanMonth = async (
  { latitude, longitude, timezone, calcMethod, school, year, month },
  { baseUrl = env.aladhanBaseUrl, timeoutMs = env.prayerCalcTimeoutMs || 5000 } = {}
) => {
  const lat = Number(latitude);
  const lon = Number(longitude);
  const method = Number(calcMethod);
  const asrSchool = Number(school);
  const y = Number(year);
  const m = Number(month);

  if (
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lon) ||
    lon < -180 ||
    lon > 180 ||
    !CALC_METHOD_IDS.includes(method) ||
    !ASR_SCHOOL_IDS.includes(asrSchool) ||
    !isValidIanaTimeZone(timezone) ||
    !Number.isInteger(y) ||
    y < 2000 ||
    y > 2100 ||
    !Number.isInteger(m) ||
    m < 1 ||
    m > 12
  ) {
    throw new Error('Invalid calculation parameters for Aladhan provider');
  }

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    method: String(method),
    school: String(asrSchool),
    timezonestring: timezone,
  });

  const normalizedBase = String(baseUrl || env.aladhanBaseUrl).replace(/\/+$/, '');
  const url = `${normalizedBase}/calendar/${y}/${m}?${params.toString()}`;

  let payload = null;
  try {
    payload = await fetchWithTimeout(url, timeoutMs);
  } catch {
    payload = await fetchWithTimeout(url, timeoutMs);
  }

  const expectedDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (!payload || !Array.isArray(payload.data) || payload.data.length !== expectedDays) {
    throw new Error('Aladhan returned incomplete monthly data');
  }

  const days = payload.data.map((item, idx) => {
    const dateISO = parseGregorianDDMMYYYY(item?.date?.gregorian?.date);
    const expectedISO = `${String(y)}-${String(m).padStart(2, '0')}-${String(idx + 1).padStart(2, '0')}`;
    const timings = item?.timings || {};

    const normalized = {
      date: dateISO || expectedISO,
      fajr: parseAladhanTime(timings.Fajr),
      sunrise: parseAladhanTime(timings.Sunrise),
      dhuhr: parseAladhanTime(timings.Dhuhr),
      asr: parseAladhanTime(timings.Asr),
      maghrib: parseAladhanTime(timings.Maghrib),
      isha: parseAladhanTime(timings.Isha),
    };

    if (dateISO !== expectedISO || !isStrictlyChronologicalDay(normalized)) {
      throw new Error(`Invalid or non-chronological Aladhan day data at ${expectedISO}`);
    }

    return normalized;
  });

  return {
    source: 'aladhan',
    days,
  };
};
