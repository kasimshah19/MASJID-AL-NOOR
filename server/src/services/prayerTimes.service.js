import env from '../config/env.js';
import {
  ASR_SCHOOL_LABELS,
  AUDIT_ACTIONS,
  CALC_METHOD_META,
  PRAYER_MODES,
  PRAYERS,
} from '../config/constants.js';
import PrayerOverride from '../models/PrayerOverride.js';
import PrayerSettings, { isVerificationCurrentlyValid } from '../models/PrayerSettings.js';
import PrayerTime from '../models/PrayerTime.js';
import ApiError from '../utils/ApiError.js';
import { getNextPrayer, getTodayInfo } from '../utils/prayerSchedule.js';
import {
  addDaysISO,
  diffDaysISO,
  hijriNow,
  resolveHijri,
  resolveHijriMonthSpan,
} from '../lib/hijri.js';
import { resolveDay } from '../lib/prayerResolver.js';
import { validateDay } from '../lib/prayerRules.js';
import { recordAudit } from './audit.service.js';
import { getAllConfirmations } from './calendar.service.js';
import {
  assertDateWithinWindow,
  assertMonthWithinWindow,
  getDayCalc,
  getMonth,
} from './prayerCalc/prayerCalc.service.js';
import {
  getActiveNotices,
  hasCoordinatesConfigured,
  recordJamaatChangeNotices,
} from './prayerSettings.service.js';
import {
  getPublishedSpecialForDate,
  listPublicSpecialTimings,
} from './specialTimings.service.js';

const formatManualDocSummary = (doc, resolvedEntry) => ({
  _id: doc._id,
  name: doc.name,
  azaanTime: resolvedEntry ? resolvedEntry.azaanTime : doc.azaanTime,
  jamaatTime: resolvedEntry ? resolvedEntry.jamaatTime : doc.jamaatTime,
  ...(doc.name === PRAYERS.JUMMAH && doc.khutbahTime
    ? { khutbahTime: doc.khutbahTime }
    : {}),
  source: resolvedEntry ? resolvedEntry.source : 'manual',
  overridden: resolvedEntry ? Boolean(resolvedEntry.overridden) : false,
  order: doc.order,
  updatedAt: doc.updatedAt,
});

export const buildCalculationInfo = (settings, calcSource = null) => {
  const verifiedValid = isVerificationCurrentlyValid(settings);
  const methodMeta = CALC_METHOD_META[settings.calcMethod] || CALC_METHOD_META[1];

  return {
    methodId: settings.calcMethod,
    methodName: methodMeta.name,
    schoolId: settings.school,
    schoolName: ASR_SCHOOL_LABELS[settings.school] || 'Hanafi',
    source: calcSource,
    verified: verifiedValid,
    verifiedAt: verifiedValid ? settings.verification?.verifiedAt || null : null,
    verifiedByName: verifiedValid ? settings.verification?.verifiedByName || null : null,
  };
};

const buildRamadanSummary = ({ todayISO, todayHijri, todayResolved, settings, confirmations }) => {
  const confOpts = {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  };

  const targetYear =
    todayHijri.month > 9 ? todayHijri.year + 1 : todayHijri.year;
  const ramadanSpan = resolveHijriMonthSpan(targetYear, 9, confOpts);
  const daysToStart = Math.max(0, diffDaysISO(ramadanSpan.startDate, todayISO));
  const isInRamadan = todayHijri.month === 9;

  return {
    active: isInRamadan,
    withinWindow: isInRamadan || (daysToStart > 0 && daysToStart <= 10),
    daysToStart: isInRamadan ? 0 : daysToStart,
    currentDay: isInRamadan ? todayHijri.day : null,
    hijriYear: targetYear,
    status: ramadanSpan.confirmed ? 'CONFIRMED' : 'EXPECTED',
    startDate: ramadanSpan.startDate,
    sehriEnd: todayResolved.sehriEnd,
    iftar: todayResolved.iftar,
    taraweeh: todayResolved.taraweeh,
  };
};

/**
 * Fetch all 6 prayer times sorted by display order (preserving Phase 5 shape),
 * plus Phase 11 resolved sun timings, Hijri now, Ramadan banner data, Eid today,
 * Jumu'ah sessions, calculation info, and Jamaat-changed notices.
 */
export const getAllPrayerTimes = async () => {
  const [docs, settings, confirmations, publishedSpecials] = await Promise.all([
    PrayerTime.find().sort({ order: 1 }).populate('updatedBy', 'name').lean(),
    PrayerSettings.getSettings(),
    getAllConfirmations(),
    listPublicSpecialTimings(),
  ]);

  const now = new Date();
  const timeZone = settings.timezone || env.tz;
  const { isFriday, dateISO: todayISO } = getTodayInfo(now, timeZone);
  const tomorrowISO = addDaysISO(todayISO, 1);

  const overrides = await PrayerOverride.find({
    dateFrom: { $lte: tomorrowISO },
    dateTo: { $gte: todayISO },
  }).lean();

  let calcToday = null;
  let calcTomorrow = null;
  if (hasCoordinatesConfigured(settings)) {
    [calcToday, calcTomorrow] = await Promise.all([
      getDayCalc(settings, todayISO, { enforceWindow: false }).catch((err) => {
        if (settings.mode === PRAYER_MODES.AUTO) throw err;
        return null;
      }),
      getDayCalc(settings, tomorrowISO, { enforceWindow: false }).catch(() => null),
    ]);
  } else if (settings.mode === PRAYER_MODES.AUTO) {
    throw ApiError.serviceUnavailable('Coordinates must be set for automatic calculation');
  }

  const todayHijri = hijriNow(
    now,
    calcToday?.maghrib || docs.find((d) => d.name === PRAYERS.MAGHRIB)?.azaanTime || null,
    timeZone,
    {
      adjustmentDays: settings.hijriAdjustmentDays || 0,
      confirmations,
    }
  );

  const todaySpecial = getPublishedSpecialForDate(todayISO, publishedSpecials);
  const tomorrowSpecial = getPublishedSpecialForDate(tomorrowISO, publishedSpecials);

  const todayResolved = resolveDay(todayISO, {
    settings,
    calcDay: calcToday,
    manualPrayers: docs,
    overrides,
    special: todaySpecial,
    hijri: todayHijri,
  });

  const tomorrowHijri = resolveHijri(tomorrowISO, {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  });

  const tomorrowResolved = resolveDay(tomorrowISO, {
    settings,
    calcDay: calcTomorrow,
    manualPrayers: docs,
    overrides,
    special: tomorrowSpecial,
    hijri: tomorrowHijri,
  });

  const resolvedMapToday = new Map(
    todayResolved.dailyPrayersAll.map((p) => [p.name, p])
  );
  const prayers = docs.map((doc) =>
    formatManualDocSummary(doc, resolvedMapToday.get(doc.name))
  );

  const jummahDoc = docs.find((d) => d.name === PRAYERS.JUMMAH);
  const todayCandidates = todayResolved.dailyPrayersAll.concat(
    jummahDoc ? [formatManualDocSummary(jummahDoc, null)] : []
  );
  const tomorrowCandidates = tomorrowResolved.dailyPrayersAll.concat(
    jummahDoc ? [formatManualDocSummary(jummahDoc, null)] : []
  );

  const nextPrayer = getNextPrayer(todayCandidates, now, timeZone, (targetDate) =>
    targetDate === tomorrowISO ? tomorrowCandidates : todayCandidates
  );

  let latestDoc = null;
  for (const doc of docs) {
    if (
      doc.updatedAt &&
      (!latestDoc || new Date(doc.updatedAt) > new Date(latestDoc.updatedAt))
    ) {
      latestDoc = doc;
    }
  }

  return {
    prayers,
    nextPrayer,
    serverTime: now.toISOString(),
    timeZone,
    isFriday,
    lastUpdatedAt: latestDoc?.updatedAt
      ? new Date(latestDoc.updatedAt).toISOString()
      : null,
    lastUpdatedBy: latestDoc?.updatedBy?.name || null,
    // Additive Phase 11 fields
    mode: settings.mode,
    calculationInfo: buildCalculationInfo(settings, todayResolved.calcSource),
    sunrise: todayResolved.sunrise,
    sunset: todayResolved.sunset,
    ishraqStart: todayResolved.ishraqStart,
    zawalStart: todayResolved.zawalStart,
    forbiddenWindows: todayResolved.forbiddenWindows,
    hijri: todayHijri,
    notices: getActiveNotices(settings, now),
    jummahSessions: todayResolved.jummahSessions,
    ramadan: buildRamadanSummary({
      todayISO,
      todayHijri,
      todayResolved,
      settings,
      confirmations,
    }),
    specialToday: todaySpecial,
  };
};

/**
 * Resolve schedule for a single YYYY-MM-DD date within the allowed public window.
 */
export const getScheduleForDate = async (dateISOParam = null) => {
  const [docs, settings, confirmations, publishedSpecials] = await Promise.all([
    PrayerTime.find().sort({ order: 1 }).lean(),
    PrayerSettings.getSettings(),
    getAllConfirmations(),
    listPublicSpecialTimings(),
  ]);

  const timeZone = settings.timezone || env.tz;
  const { dateISO: todayISO } = getTodayInfo(new Date(), timeZone);
  const dateISO = dateISOParam || todayISO;

  assertDateWithinWindow(dateISO, timeZone);

  const [calcDay, overrides] = await Promise.all([
    hasCoordinatesConfigured(settings)
      ? getDayCalc(settings, dateISO, { enforceWindow: true }).catch((err) => {
          if (settings.mode === PRAYER_MODES.AUTO) throw err;
          return null;
        })
      : Promise.resolve(null),
    PrayerOverride.find({
      dateFrom: { $lte: dateISO },
      dateTo: { $gte: dateISO },
    }).lean(),
  ]);

  const hijri = resolveHijri(dateISO, {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  });
  const special = getPublishedSpecialForDate(dateISO, publishedSpecials);

  const resolved = resolveDay(dateISO, {
    settings,
    calcDay,
    manualPrayers: docs,
    overrides,
    special,
    hijri,
  });

  return {
    ...resolved,
    mode: settings.mode,
    timeZone,
    calculationInfo: buildCalculationInfo(settings, resolved.calcSource),
    notices: dateISO === todayISO ? getActiveNotices(settings) : [],
  };
};

/**
 * Resolve all days of a Gregorian month for the monthly printable timetable.
 */
export const getScheduleForMonth = async (yearParam = null, monthParam = null) => {
  const [docs, settings, confirmations, publishedSpecials] = await Promise.all([
    PrayerTime.find().sort({ order: 1 }).lean(),
    PrayerSettings.getSettings(),
    getAllConfirmations(),
    listPublicSpecialTimings(),
  ]);

  const timeZone = settings.timezone || env.tz;
  const { dateISO: todayISO } = getTodayInfo(new Date(), timeZone);
  const [curYear, curMonth] = todayISO.split('-').map(Number);
  const year = Number(yearParam || curYear);
  const month = Number(monthParam || curMonth);

  assertMonthWithinWindow(year, month, timeZone);

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDate = `${String(year)}-${String(month).padStart(2, '0')}-01`;
  const lastDate = `${String(year)}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

  const [calcMonth, overrides] = await Promise.all([
    hasCoordinatesConfigured(settings)
      ? getMonth(settings, year, month, { enforceWindow: true }).catch((err) => {
          if (settings.mode === PRAYER_MODES.AUTO) throw err;
          return null;
        })
      : Promise.resolve(null),
    PrayerOverride.find({
      dateFrom: { $lte: lastDate },
      dateTo: { $gte: firstDate },
    }).lean(),
  ]);

  const calcByDate = new Map((calcMonth?.days || []).map((d) => [d.date, d]));
  const days = [];

  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateISO = `${String(year)}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const rawCalc = calcByDate.get(dateISO);
    const calcDay = rawCalc
      ? { ...rawCalc, sunset: rawCalc.maghrib, source: calcMonth?.source || null }
      : null;

    const hijri = resolveHijri(dateISO, {
      adjustmentDays: settings.hijriAdjustmentDays || 0,
      confirmations,
    });
    const special = getPublishedSpecialForDate(dateISO, publishedSpecials);

    const dayResolved = resolveDay(dateISO, {
      settings,
      calcDay,
      manualPrayers: docs,
      overrides,
      special,
      hijri,
    });

    days.push({
      ...dayResolved,
      isToday: dateISO === todayISO,
    });
  }

  return {
    year,
    month,
    todayISO,
    timeZone,
    mode: settings.mode,
    calculationInfo: buildCalculationInfo(settings, calcMonth?.source || null),
    days,
  };
};

/**
 * Update a single prayer's Azaan, Jamaat (and optional Jumu'ah Khutbah) times.
 * - Blocked in AUTO mode with 409 for the 5 daily prayers (JUMMAH always editable).
 * - Enforces Islamic Rules 1, 3, and 4 against calculated start times when coordinates are set.
 */
export const updateOnePrayer = async (
  name,
  { azaanTime, jamaatTime, khutbahTime = undefined },
  actor,
  req = null
) => {
  if (khutbahTime !== undefined && khutbahTime !== null && name !== PRAYERS.JUMMAH) {
    throw ApiError.badRequest('khutbahTime is only allowed for JUMMAH', [
      { field: 'khutbahTime', message: 'khutbahTime is only allowed for JUMMAH' },
    ]);
  }

  const [prayer, settings, allDocs] = await Promise.all([
    PrayerTime.findOne({ name }),
    PrayerSettings.getSettings(),
    PrayerTime.find().sort({ order: 1 }).lean(),
  ]);

  if (!prayer) {
    throw ApiError.notFound(`Prayer time "${name}" not found`);
  }

  if (settings.mode === PRAYER_MODES.AUTO && name !== PRAYERS.JUMMAH) {
    throw ApiError.conflict(
      'Automatic mode is on. Change jamaat rules or add a date override instead.'
    );
  }

  const nextKhutbah =
    name === PRAYERS.JUMMAH && khutbahTime !== undefined
      ? khutbahTime
      : prayer.khutbahTime;

  if (
    prayer.azaanTime === azaanTime &&
    prayer.jamaatTime === jamaatTime &&
    (prayer.khutbahTime || null) === (nextKhutbah || null)
  ) {
    await prayer.populate('updatedBy', 'name');
    return {
      prayer: prayer.toJSON(),
      warnings: [],
    };
  }

  const { dateISO: todayISO } = getTodayInfo(new Date(), settings.timezone);
  const calcDay = hasCoordinatesConfigured(settings)
    ? await getDayCalc(settings, todayISO, { enforceWindow: false }).catch(() => null)
    : null;

  const mergedPrayers = allDocs.map((d) =>
    d.name === name
      ? {
          ...d,
          azaanTime,
          jamaatTime,
          khutbahTime: nextKhutbah,
        }
      : d
  );

  const check = validateDay({
    date: todayISO,
    prayers: mergedPrayers.filter((p) => p.name !== PRAYERS.JUMMAH),
    jummahSessions:
      name === PRAYERS.JUMMAH
        ? [
            {
              label: "Jumu'ah Session 1",
              azaanTime,
              khutbahTime: nextKhutbah || azaanTime,
              jamaatTime,
            },
            ...(settings.jummahExtraSessions || []),
          ]
        : [],
    calcDay,
    forbiddenWindows: settings.forbiddenWindows,
    isFriday: false,
  });

  const targetErrors = check.errors.filter(
    (e) =>
      e.field === name ||
      e.field.startsWith(`${name}.`) ||
      (name === PRAYERS.JUMMAH && e.field.startsWith('JUMMAH'))
  );
  if (targetErrors.length > 0) {
    const formatted = targetErrors.map((e) => ({
      field: e.field.split('.').slice(-1)[0] || e.field,
      message: e.message,
    }));
    throw ApiError.badRequest(formatted[0].message, formatted);
  }

  const jamaatChanged = prayer.jamaatTime !== jamaatTime;
  const actorId = actor?._id || actor?.id || actor;
  prayer.azaanTime = azaanTime;
  prayer.jamaatTime = jamaatTime;
  if (name === PRAYERS.JUMMAH && khutbahTime !== undefined) {
    prayer.khutbahTime = khutbahTime;
  }
  prayer.updatedBy = actorId;
  await prayer.save();
  await prayer.populate('updatedBy', 'name');

  if (jamaatChanged) {
    await recordJamaatChangeNotices([name], { source: 'manual' });
  }

  await recordAudit({
    req,
    actor: typeof actor === 'object' ? actor : null,
    action: AUDIT_ACTIONS.PRAYERS_UPDATED,
    entityType: 'PrayerTime',
    entityId: prayer._id,
    metadata: { updatedPrayers: [name] },
  });

  const warnings = check.warnings.filter(
    (w) => w.field === name || w.field.startsWith(`${name}.`)
  );

  return {
    prayer: prayer.toJSON(),
    warnings,
  };
};

/**
 * Update all 6 prayer times using a bulkWrite.
 * Rejected with 409 when mode is AUTO.
 */
export const updateAllPrayers = async (prayersPayload, actor, req = null) => {
  const [existingDocs, settings] = await Promise.all([
    PrayerTime.find().sort({ order: 1 }).lean(),
    PrayerSettings.getSettings(),
  ]);

  if (settings.mode === PRAYER_MODES.AUTO) {
    throw ApiError.conflict(
      'Automatic mode is on. Change jamaat rules or add a date override instead.'
    );
  }

  const existingByName = new Map(existingDocs.map((d) => [d.name, d]));
  for (const item of prayersPayload) {
    if (!existingByName.has(item.name)) {
      throw ApiError.notFound(`Prayer time "${item.name}" not found`);
    }
  }

  const changedItems = prayersPayload.filter((item) => {
    const current = existingByName.get(item.name);
    const nextKhutbah =
      item.khutbahTime !== undefined ? item.khutbahTime : current.khutbahTime;
    return (
      current.azaanTime !== item.azaanTime ||
      current.jamaatTime !== item.jamaatTime ||
      (current.khutbahTime || null) !== (nextKhutbah || null)
    );
  });

  if (changedItems.length === 0) {
    const data = await getAllPrayerTimes();
    return { ...data, warnings: [] };
  }

  const { dateISO: todayISO } = getTodayInfo(new Date(), settings.timezone);
  const calcDay = hasCoordinatesConfigured(settings)
    ? await getDayCalc(settings, todayISO, { enforceWindow: false }).catch(() => null)
    : null;

  const jummahItem = prayersPayload.find((p) => p.name === PRAYERS.JUMMAH);
  const check = validateDay({
    date: todayISO,
    prayers: prayersPayload.filter((p) => p.name !== PRAYERS.JUMMAH),
    jummahSessions: jummahItem
      ? [
          {
            label: "Jumu'ah Session 1",
            azaanTime: jummahItem.azaanTime,
            khutbahTime: jummahItem.khutbahTime || jummahItem.azaanTime,
            jamaatTime: jummahItem.jamaatTime,
          },
          ...(settings.jummahExtraSessions || []),
        ]
      : [],
    calcDay,
    forbiddenWindows: settings.forbiddenWindows,
    isFriday: false,
  });

  // Map errors back to `prayers.<index>.<subField>` so UI field mapping works identically
  const indexByName = new Map(prayersPayload.map((p, idx) => [p.name, idx]));
  const changedNamesSet = new Set(changedItems.map((i) => i.name));
  const blockingErrors = check.errors.filter((err) => {
    const root = err.field.split('.')[0];
    return changedNamesSet.has(root) || root.startsWith('jummahExtraSessions');
  });

  if (blockingErrors.length > 0) {
    const mapped = blockingErrors.map((err) => {
      const [root, sub] = err.field.split('.');
      if (indexByName.has(root) && sub) {
        return { field: `prayers.${indexByName.get(root)}.${sub}`, message: err.message };
      }
      return err;
    });
    throw ApiError.badRequest(mapped[0].message, mapped);
  }

  const actorId = actor?._id || actor?.id || actor;
  const changedJamaatPrayers = changedItems
    .filter((item) => existingByName.get(item.name)?.jamaatTime !== item.jamaatTime)
    .map((item) => item.name);

  await PrayerTime.bulkWrite(
    changedItems.map((item) => ({
      updateOne: {
        filter: { name: item.name },
        update: {
          $set: {
            azaanTime: item.azaanTime,
            jamaatTime: item.jamaatTime,
            ...(item.name === PRAYERS.JUMMAH && item.khutbahTime !== undefined
              ? { khutbahTime: item.khutbahTime }
              : {}),
            updatedBy: actorId,
          },
        },
      },
    }))
  );

  if (changedJamaatPrayers.length > 0) {
    await recordJamaatChangeNotices(changedJamaatPrayers, { source: 'manual' });
  }

  await recordAudit({
    req,
    actor: typeof actor === 'object' ? actor : null,
    action: AUDIT_ACTIONS.PRAYERS_UPDATED,
    entityType: 'PrayerTime',
    entityId: null,
    metadata: { updatedPrayers: changedItems.map((item) => item.name) },
  });

  const full = await getAllPrayerTimes();
  return {
    ...full,
    warnings: check.warnings,
  };
};
