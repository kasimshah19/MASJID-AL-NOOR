import { toMinutes } from './prayerRules.js';

export const HIJRI_MONTH_NAMES = Object.freeze([
  Object.freeze({ month: 1, en: 'Muharram', ar: 'محرم' }),
  Object.freeze({ month: 2, en: 'Safar', ar: 'صفر' }),
  Object.freeze({ month: 3, en: "Rabi' al-Awwal", ar: 'ربيع الأول' }),
  Object.freeze({ month: 4, en: "Rabi' al-Thani", ar: 'ربيع الثاني' }),
  Object.freeze({ month: 5, en: 'Jumada al-Awwal', ar: 'جمادى الأولى' }),
  Object.freeze({ month: 6, en: 'Jumada al-Thani', ar: 'جمادى الثانية' }),
  Object.freeze({ month: 7, en: 'Rajab', ar: 'رجب' }),
  Object.freeze({ month: 8, en: "Sha'ban", ar: 'شعبان' }),
  Object.freeze({ month: 9, en: 'Ramadan', ar: 'رمضان' }),
  Object.freeze({ month: 10, en: 'Shawwal', ar: 'شوال' }),
  Object.freeze({ month: 11, en: "Dhul Qi'dah", ar: 'ذو القعدة' }),
  Object.freeze({ month: 12, en: 'Dhul Hijjah', ar: 'ذو الحجة' }),
]);

const MS_PER_DAY = 86_400_000;

const umalquraFormatter = new Intl.DateTimeFormat(
  'en-u-ca-islamic-umalqura-nu-latn',
  {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }
);

/**
 * Verify Node ICU supports the `islamic-umalqura` calendar with Latin digits.
 */
export const assertIslamicCalendarSupported = () => {
  const cal = umalquraFormatter.resolvedOptions().calendar;
  if (cal !== 'islamic-umalqura') {
    throw new Error(
      `Node Intl runtime must support "islamic-umalqura" calendar (got "${cal}"). Check Node ICU data.`
    );
  }
  const sample = computedHijri('2026-02-18');
  if (!Number.isInteger(sample.year) || sample.month < 1 || sample.month > 12) {
    throw new Error('Node Intl islamic-umalqura formatter returned invalid parts');
  }
};

export const addDaysISO = (dateISO, deltaDays) => {
  const [y, m, d] = String(dateISO).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Number(deltaDays || 0), 12, 0, 0));
  return dt.toISOString().slice(0, 10);
};

export const diffDaysISO = (dateA, dateB) => {
  const [ya, ma, da] = String(dateA).split('-').map(Number);
  const [yb, mb, db] = String(dateB).split('-').map(Number);
  const utcA = Date.UTC(ya, ma - 1, da, 12, 0, 0);
  const utcB = Date.UTC(yb, mb - 1, db, 12, 0, 0);
  return Math.round((utcA - utcB) / MS_PER_DAY);
};

export const getHijriMonthName = (monthNumber) => {
  const found = HIJRI_MONTH_NAMES.find((m) => m.month === Number(monthNumber));
  return found
    ? { en: found.en, ar: found.ar }
    : { en: `Month ${monthNumber}`, ar: '' };
};

export const shiftHijriMonth = (hijriYear, hijriMonth, deltaMonths) => {
  const total = Number(hijriYear) * 12 + (Number(hijriMonth) - 1) + deltaMonths;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12 + 1;
  return { hijriYear: year, hijriMonth: month };
};

/**
 * Pure computed Umm al-Qura Hijri date for a YYYY-MM-DD Gregorian date (noon UTC prevents DST/boundary shifts).
 */
export const computedHijri = (gregorianDate) => {
  const dateISO =
    gregorianDate instanceof Date
      ? gregorianDate.toISOString().slice(0, 10)
      : String(gregorianDate);
  const [y, m, d] = dateISO.split('-').map(Number);
  const noonUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const parts = umalquraFormatter.formatToParts(noonUtc);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));

  return {
    day: Number(map.day),
    month: Number(map.month),
    year: Number(map.year),
  };
};

/**
 * Find the computed Gregorian start YYYY-MM-DD for day 1 of a given (hijriYear, hijriMonth).
 */
export const findComputedMonthStart = (hijriYear, hijriMonth) => {
  // Hijri epoch ~622-07-16, lunar year ~354.36707 days, lunar month ~29.530589 days
  const monthsSinceEpoch = (Number(hijriYear) - 1) * 12 + (Number(hijriMonth) - 1);
  const approxDays = Math.round(monthsSinceEpoch * 29.530589);
  const epochUtc = Date.UTC(622, 6, 16, 12, 0, 0);
  let cursorISO = new Date(epochUtc + approxDays * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);

  for (let iter = 0; iter < 15; iter += 1) {
    const cur = computedHijri(cursorISO);
    const monthDiff =
      (Number(hijriYear) - cur.year) * 12 + (Number(hijriMonth) - cur.month);
    if (monthDiff === 0 && cur.day === 1) {
      return cursorISO;
    }
    if (monthDiff === 0) {
      cursorISO = addDaysISO(cursorISO, -(cur.day - 1));
    } else {
      cursorISO = addDaysISO(cursorISO, Math.round(monthDiff * 29.53) - (cur.day - 1));
    }
  }

  return cursorISO;
};

const indexConfirmations = (confirmations = []) => {
  const map = new Map();
  for (const c of confirmations) {
    if (c && c.hijriYear && c.hijriMonth && c.startsOn) {
      map.set(`${c.hijriYear}-${c.hijriMonth}`, c);
    }
  }
  return map;
};

/**
 * Build consistent starts for a contiguous sequence of Hijri months around an anchor,
 * guaranteeing every month resolves to 29 or 30 days and honoring moon-sighting confirmations.
 */
const buildConsistentTimeline = (centerYear, centerMonth, adjustmentDays, confMap) => {
  const nodes = [];
  for (let offset = -2; offset <= 2; offset += 1) {
    const { hijriYear, hijriMonth } = shiftHijriMonth(centerYear, centerMonth, offset);
    const key = `${hijriYear}-${hijriMonth}`;
    const conf = confMap.get(key) || null;
    const computedStart = findComputedMonthStart(hijriYear, hijriMonth);
    const rawStart = conf
      ? conf.startsOn
      : addDaysISO(computedStart, Number(adjustmentDays || 0));

    nodes.push({
      hijriYear,
      hijriMonth,
      computedStart,
      startsOn: rawStart,
      confirmed: Boolean(conf),
      confirmation: conf,
    });
  }

  // Forward pass: keep unconfirmed month gaps in [29, 30] relative to confirmed predecessors
  for (let i = 1; i < nodes.length; i += 1) {
    const prev = nodes[i - 1];
    const cur = nodes[i];
    const gap = diffDaysISO(cur.startsOn, prev.startsOn);
    if (!cur.confirmed) {
      if (gap < 29) cur.startsOn = addDaysISO(prev.startsOn, 29);
      else if (gap > 30) cur.startsOn = addDaysISO(prev.startsOn, 30);
    }
  }

  // Backward pass: if a later confirmed month makes an unconfirmed previous month <29 or >30, adjust the unconfirmed previous month
  for (let i = nodes.length - 2; i >= 0; i -= 1) {
    const cur = nodes[i];
    const next = nodes[i + 1];
    const gap = diffDaysISO(next.startsOn, cur.startsOn);
    if (!cur.confirmed) {
      if (gap < 29) cur.startsOn = addDaysISO(next.startsOn, -29);
      else if (gap > 30) cur.startsOn = addDaysISO(next.startsOn, -30);
    }
  }

  return nodes;
};

/**
 * Pure Hijri date resolver for any Gregorian YYYY-MM-DD date.
 */
export const resolveHijri = (
  dateISO,
  { adjustmentDays = 0, confirmations = [] } = {}
) => {
  const confMap = indexConfirmations(confirmations);
  const approx = computedHijri(addDaysISO(dateISO, -Number(adjustmentDays || 0)));
  const nodes = buildConsistentTimeline(
    approx.year,
    approx.month,
    adjustmentDays,
    confMap
  );

  for (let i = 0; i < nodes.length - 1; i += 1) {
    const cur = nodes[i];
    const next = nodes[i + 1];
    if (dateISO >= cur.startsOn && dateISO < next.startsOn) {
      const day = diffDaysISO(dateISO, cur.startsOn) + 1;
      const monthLength = diffDaysISO(next.startsOn, cur.startsOn);
      return {
        day,
        month: cur.hijriMonth,
        year: cur.hijriYear,
        monthName: getHijriMonthName(cur.hijriMonth),
        confirmed: cur.confirmed,
        monthLength: monthLength === 29 || monthLength === 30 ? monthLength : 30,
        monthStartsOn: cur.startsOn,
        nextMonthStartsOn: next.startsOn,
        confirmationSource: cur.confirmation?.source || null,
      };
    }
  }

  // Defensive fallback to Intl computed value if outside +-2 month bracket
  const fallback = computedHijri(dateISO);
  return {
    day: fallback.day,
    month: fallback.month,
    year: fallback.year,
    monthName: getHijriMonthName(fallback.month),
    confirmed: false,
    monthLength: 30,
    monthStartsOn: findComputedMonthStart(fallback.year, fallback.month),
    nextMonthStartsOn: findComputedMonthStart(
      ...Object.values(shiftHijriMonth(fallback.year, fallback.month, 1))
    ),
    confirmationSource: null,
  };
};

/**
 * Resolve the Gregorian start date and length of a specific Hijri (year, month).
 */
export const resolveHijriMonthSpan = (
  hijriYear,
  hijriMonth,
  { adjustmentDays = 0, confirmations = [] } = {}
) => {
  const confMap = indexConfirmations(confirmations);
  const nodes = buildConsistentTimeline(
    Number(hijriYear),
    Number(hijriMonth),
    adjustmentDays,
    confMap
  );
  const idx = nodes.findIndex(
    (n) => n.hijriYear === Number(hijriYear) && n.hijriMonth === Number(hijriMonth)
  );
  const cur = nodes[idx];
  const next = nodes[idx + 1];
  const length = diffDaysISO(next.startsOn, cur.startsOn);

  return {
    hijriYear: cur.hijriYear,
    hijriMonth: cur.hijriMonth,
    monthName: getHijriMonthName(cur.hijriMonth),
    startDate: cur.startsOn,
    endDate: addDaysISO(next.startsOn, -1),
    nextMonthStartDate: next.startsOn,
    length: length === 29 || length === 30 ? length : 30,
    confirmed: cur.confirmed,
    nextMonthConfirmed: next.confirmed,
    confirmationSource: cur.confirmation?.source || null,
  };
};

/**
 * Live Hijri date following Rule 9 (Islamic day begins at Maghrib).
 */
export const hijriNow = (
  now = new Date(),
  maghribTime = null,
  timeZone = 'Asia/Kolkata',
  { adjustmentDays = 0, confirmations = [] } = {}
) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const todayISO = `${map.year}-${map.month}-${map.day}`;
  const nowMinutes = Number(map.hour) * 60 + Number(map.minute);
  const maghribMin = toMinutes(maghribTime);

  const afterMaghrib = maghribMin !== null && nowMinutes >= maghribMin;
  const targetISO = afterMaghrib ? addDaysISO(todayISO, 1) : todayISO;
  const resolved = resolveHijri(targetISO, { adjustmentDays, confirmations });

  return {
    ...resolved,
    afterMaghrib,
  };
};
