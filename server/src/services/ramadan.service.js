import PrayerOverride from '../models/PrayerOverride.js';
import PrayerSettings from '../models/PrayerSettings.js';
import PrayerTime from '../models/PrayerTime.js';
import ApiError from '../utils/ApiError.js';
import { getTodayInfo } from '../utils/prayerSchedule.js';
import {
  addDaysISO,
  hijriNow,
  resolveHijriMonthSpan,
} from '../lib/hijri.js';
import { addMinutesHHmm } from '../lib/prayerRules.js';
import { getAllConfirmations } from './calendar.service.js';
import { getMonth } from './prayerCalc/prayerCalc.service.js';

const WEEKDAY_NAMES = Object.freeze(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);

export const getRamadanCalendar = async (hijriYearParam = null) => {
  const [settings, confirmations, manualPrayers] = await Promise.all([
    PrayerSettings.getSettings(),
    getAllConfirmations(),
    PrayerTime.find().sort({ order: 1 }).lean(),
  ]);

  const now = new Date();
  const { dateISO: todayISO } = getTodayInfo(now, settings.timezone);
  const maghribManual = manualPrayers.find((p) => p.name === 'MAGHRIB');

  const todayHijri = hijriNow(now, maghribManual?.azaanTime || null, settings.timezone, {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  });

  const defaultHijriYear =
    todayHijri.month > 9 ? todayHijri.year + 1 : todayHijri.year;
  const targetYear = Number(hijriYearParam || defaultHijriYear);

  if (targetYear < todayHijri.year - 2 || targetYear > todayHijri.year + 1) {
    throw ApiError.badRequest(
      `Requested Ramadan year must be between ${todayHijri.year - 2} and ${todayHijri.year + 1}`
    );
  }

  const confOpts = {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  };

  const ramadanSpan = resolveHijriMonthSpan(targetYear, 9, confOpts);
  const shawwalSpan = resolveHijriMonthSpan(targetYear, 10, confOpts);

  const lengthConfirmed = Boolean(ramadanSpan.confirmed && shawwalSpan.confirmed);
  const totalDays = lengthConfirmed ? ramadanSpan.length : 30;
  const endDate = addDaysISO(ramadanSpan.startDate, totalDays - 1);

  // Determine months covered by Ramadan dates so calculation fetches batch cleanly
  const monthsToFetch = new Set();
  for (let i = 0; i < totalDays; i += 1) {
    const d = addDaysISO(ramadanSpan.startDate, i);
    monthsToFetch.add(d.slice(0, 7));
  }

  const calcByDate = new Map();
  await Promise.all(
    [...monthsToFetch].map(async (ym) => {
      const [y, m] = ym.split('-').map(Number);
      try {
        const res = await getMonth(settings, y, m, { enforceWindow: false });
        for (const day of res.days) {
          calcByDate.set(day.date, day);
        }
      } catch {
        // Degrade safely if calc fails
      }
    })
  );

  const overrides = await PrayerOverride.find({
    prayer: { $in: ['FAJR', 'MAGHRIB'] },
    dateFrom: { $lte: endDate },
    dateTo: { $gte: ramadanSpan.startDate },
  }).lean();

  const sehriPrecaution = Number(settings.ramadan?.sehriPrecautionMinutes ?? 0);
  const iftarOffset = Number(settings.ramadan?.iftarOffsetMinutes ?? 0);
  const fajrManual = manualPrayers.find((p) => p.name === 'FAJR')?.azaanTime || '05:00';
  const maghribDefault = maghribManual?.azaanTime || '18:30';

  const days = [];
  for (let i = 0; i < totalDays; i += 1) {
    const dateISO = addDaysISO(ramadanSpan.startDate, i);
    const [y, m, d] = dateISO.split('-').map(Number);
    const weekday =
      WEEKDAY_NAMES[new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay()];

    const calc = calcByDate.get(dateISO);
    const fajrOv = overrides.find(
      (o) => o.prayer === 'FAJR' && o.dateFrom <= dateISO && dateISO <= o.dateTo
    );
    const maghribOv = overrides.find(
      (o) => o.prayer === 'MAGHRIB' && o.dateFrom <= dateISO && dateISO <= o.dateTo
    );

    const fajrAzaan =
      fajrOv?.azaanTime ||
      (calc?.fajr
        ? addMinutesHHmm(calc.fajr, Number(settings.azaanOffsets?.FAJR ?? 0))
        : fajrManual);

    const maghribAzaan =
      maghribOv?.azaanTime ||
      (calc?.maghrib
        ? addMinutesHHmm(calc.maghrib, Number(settings.azaanOffsets?.MAGHRIB ?? 0))
        : maghribDefault);

    const sehriBase = fajrOv?.azaanTime || calc?.fajr || fajrManual;
    const iftarBase = maghribOv?.azaanTime || calc?.maghrib || maghribDefault;

    days.push({
      ramadanDay: i + 1,
      date: dateISO,
      weekday,
      isToday: dateISO === todayISO,
      fajrAzaan,
      sehriEnd: addMinutesHHmm(sehriBase, -sehriPrecaution),
      maghribAzaan,
      iftar: addMinutesHHmm(iftarBase, iftarOffset),
      taraweeh: settings.ramadan?.taraweehTime || null,
    });
  }

  return {
    hijriYear: targetYear,
    status: ramadanSpan.confirmed ? 'CONFIRMED' : 'EXPECTED',
    confirmationSource: ramadanSpan.confirmationSource,
    startDate: ramadanSpan.startDate,
    endDate,
    length: totalDays,
    lengthConfirmed,
    lengthNote: lengthConfirmed
      ? `${totalDays} days (confirmed)`
      : '29 or 30 days depending on moon sighting',
    taraweehTime: settings.ramadan?.taraweehTime || null,
    taraweehRakats: settings.ramadan?.taraweehRakats || null,
    sehriPrecautionMinutes: sehriPrecaution,
    iftarOffsetMinutes: iftarOffset,
    days,
  };
};
