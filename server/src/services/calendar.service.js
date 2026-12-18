import { AUDIT_ACTIONS } from '../config/constants.js';
import { getEventsForHijriDay } from '../config/hijriEvents.js';
import HijriMonthStart from '../models/HijriMonthStart.js';
import PrayerSettings from '../models/PrayerSettings.js';
import PrayerTime from '../models/PrayerTime.js';
import ApiError from '../utils/ApiError.js';
import { getTodayInfo } from '../utils/prayerSchedule.js';
import {
  addDaysISO,
  diffDaysISO,
  findComputedMonthStart,
  getHijriMonthName,
  hijriNow,
  resolveHijri,
  shiftHijriMonth,
} from '../lib/hijri.js';
import { recordAudit } from './audit.service.js';
import { assertMonthWithinWindow, getDayCalc } from './prayerCalc/prayerCalc.service.js';

export const getAllConfirmations = async () =>
  HijriMonthStart.find({}).sort({ hijriYear: 1, hijriMonth: 1 }).lean();

export const getConfirmationsWithExpected = async () => {
  const [settings, confirmations] = await Promise.all([
    PrayerSettings.getSettings(),
    getAllConfirmations(),
  ]);

  const { dateISO } = getTodayInfo(new Date(), settings.timezone);
  const currentHijri = resolveHijri(dateISO, {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  });

  const confMap = new Map(
    confirmations.map((c) => [`${c.hijriYear}-${c.hijriMonth}`, c])
  );

  const upcomingMonths = [];
  for (let i = -1; i <= 14; i += 1) {
    const { hijriYear, hijriMonth } = shiftHijriMonth(
      currentHijri.year,
      currentHijri.month,
      i
    );
    const computedStart = findComputedMonthStart(hijriYear, hijriMonth);
    const expectedStart = addDaysISO(
      computedStart,
      Number(settings.hijriAdjustmentDays || 0)
    );
    const nextShift = shiftHijriMonth(hijriYear, hijriMonth, 1);
    const nextComputedStart = findComputedMonthStart(
      nextShift.hijriYear,
      nextShift.hijriMonth
    );
    const confirmation = confMap.get(`${hijriYear}-${hijriMonth}`) || null;

    upcomingMonths.push({
      hijriYear,
      hijriMonth,
      monthName: getHijriMonthName(hijriMonth),
      expectedStart,
      expectedLength: diffDaysISO(nextComputedStart, computedStart),
      confirmed: Boolean(confirmation),
      confirmation,
    });
  }

  return {
    confirmations,
    months: upcomingMonths,
    adjustmentDays: settings.hijriAdjustmentDays || 0,
  };
};

export const upsertConfirmation = async (
  hijriYear,
  hijriMonth,
  { startsOn, source, note = '' },
  actor,
  req = null
) => {
  const expectedStart = findComputedMonthStart(hijriYear, hijriMonth);
  const drift = diffDaysISO(startsOn, expectedStart);

  if (Math.abs(drift) > 3) {
    throw ApiError.badRequest(
      `Confirmation date (${startsOn}) must be within +/-3 days of expected computed start (${expectedStart})`,
      [{ field: 'startsOn', message: `Must be within +/-3 days of ${expectedStart}` }]
    );
  }

  const prevRef = shiftHijriMonth(hijriYear, hijriMonth, -1);
  const nextRef = shiftHijriMonth(hijriYear, hijriMonth, 1);

  const [prevConf, nextConf] = await Promise.all([
    HijriMonthStart.findOne(prevRef).lean(),
    HijriMonthStart.findOne(nextRef).lean(),
  ]);

  if (prevConf) {
    const prevLength = diffDaysISO(startsOn, prevConf.startsOn);
    if (prevLength !== 29 && prevLength !== 30) {
      throw ApiError.badRequest(
        `Implied length of previous Hijri month (${prevRef.hijriMonth}/${prevRef.hijriYear}) would be ${prevLength} days; Islamic months must be 29 or 30 days`,
        [{ field: 'startsOn', message: 'Previous confirmed month length must be 29 or 30 days' }]
      );
    }
  }

  if (nextConf) {
    const curLength = diffDaysISO(nextConf.startsOn, startsOn);
    if (curLength !== 29 && curLength !== 30) {
      throw ApiError.badRequest(
        `Implied length of this month before next confirmed start (${nextConf.startsOn}) would be ${curLength} days; Islamic months must be 29 or 30 days`,
        [{ field: 'startsOn', message: 'Month length must be 29 or 30 days' }]
      );
    }
  }

  const doc = await HijriMonthStart.findOneAndUpdate(
    { hijriYear, hijriMonth },
    {
      $set: {
        startsOn,
        source,
        note: note || '',
        confirmedBy: actor?._id || actor?.id,
        confirmedByName: actor?.name || '',
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.CALENDAR_MONTH_CONFIRMED,
    entityType: 'HijriMonthStart',
    entityId: doc._id,
    metadata: { hijriYear, hijriMonth, startsOn, source },
  });

  return doc.toJSON();
};

export const deleteConfirmation = async (hijriYear, hijriMonth, actor, req = null) => {
  const existing = await HijriMonthStart.findOne({ hijriYear, hijriMonth });
  if (!existing) {
    throw ApiError.notFound('Hijri month confirmation not found');
  }

  const deletedId = existing._id;
  await HijriMonthStart.deleteOne({ _id: deletedId });

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.CALENDAR_MONTH_UNCONFIRMED,
    entityType: 'HijriMonthStart',
    entityId: deletedId,
    metadata: { hijriYear, hijriMonth },
  });

  return { deleted: true, hijriYear, hijriMonth };
};

export const getHijriTodaySummary = async () => {
  const [settings, confirmations, maghribManual] = await Promise.all([
    PrayerSettings.getSettings(),
    getAllConfirmations(),
    PrayerTime.findOne({ name: 'MAGHRIB' }).lean(),
  ]);

  const now = new Date();
  const { dateISO } = getTodayInfo(now, settings.timezone);
  let maghribTime = maghribManual?.azaanTime || null;

  try {
    const calcDay = await getDayCalc(settings, dateISO, { enforceWindow: false });
    if (calcDay?.maghrib) {
      maghribTime = calcDay.maghrib;
    }
  } catch {
    // Fallback to manual Maghrib if calculation fails
  }

  const hijri = hijriNow(now, maghribTime, settings.timezone, {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  });

  return {
    dateISO,
    timeZone: settings.timezone,
    maghribTime,
    hijri,
  };
};

export const getHijriCalendarMonthGrid = async ({
  year,
  month,
  includeSunnahFasts = true,
} = {}) => {
  const [settings, confirmations] = await Promise.all([
    PrayerSettings.getSettings(),
    getAllConfirmations(),
  ]);

  const { dateISO: todayISO } = getTodayInfo(new Date(), settings.timezone);
  const [curYear, curMonth] = todayISO.split('-').map(Number);
  const targetYear = Number(year || curYear);
  const targetMonth = Number(month || curMonth);

  assertMonthWithinWindow(targetYear, targetMonth, settings.timezone);

  const daysInMonth = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const confOptions = {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  };

  const days = [];
  const hijriMonthsRepresented = new Map();

  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateISO = `${String(targetYear)}-${String(targetMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const weekdayIndex = new Date(Date.UTC(targetYear, targetMonth - 1, d, 12, 0, 0)).getUTCDay();
    const hijri = resolveHijri(dateISO, confOptions);
    const events = getEventsForHijriDay({
      month: hijri.month,
      day: hijri.day,
      weekdayIndex: includeSunnahFasts ? weekdayIndex : null,
    });

    const key = `${hijri.year}-${hijri.month}`;
    if (!hijriMonthsRepresented.has(key)) {
      hijriMonthsRepresented.set(key, {
        hijriYear: hijri.year,
        hijriMonth: hijri.month,
        monthName: hijri.monthName,
        confirmed: hijri.confirmed,
        confirmationSource: hijri.confirmationSource,
      });
    }

    days.push({
      date: dateISO,
      gregorianDay: d,
      weekdayIndex,
      isToday: dateISO === todayISO,
      isFriday: weekdayIndex === 5,
      hijri: {
        day: hijri.day,
        month: hijri.month,
        year: hijri.year,
        monthName: hijri.monthName,
        confirmed: hijri.confirmed,
      },
      events,
    });
  }

  return {
    year: targetYear,
    month: targetMonth,
    todayISO,
    daysInMonth,
    firstWeekdayIndex: days[0]?.weekdayIndex ?? 0,
    hijriMonths: [...hijriMonthsRepresented.values()],
    days,
  };
};
