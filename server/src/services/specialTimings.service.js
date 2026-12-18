import {
  AUDIT_ACTIONS,
  SPECIAL_TIMING_STATUSES,
  SPECIAL_TIMING_TYPES,
} from '../config/constants.js';
import PrayerSettings from '../models/PrayerSettings.js';
import SpecialTiming from '../models/SpecialTiming.js';
import ApiError from '../utils/ApiError.js';
import { getTodayInfo } from '../utils/prayerSchedule.js';
import { addDaysISO, resolveHijri, resolveHijriMonthSpan } from '../lib/hijri.js';
import { validateEidSession } from '../lib/prayerRules.js';
import { recordAudit } from './audit.service.js';
import { getAllConfirmations } from './calendar.service.js';
import { getDayCalc } from './prayerCalc/prayerCalc.service.js';

export const deriveEidDate = (type, hijriYear, { adjustmentDays = 0, confirmations = [] }) => {
  if (type === SPECIAL_TIMING_TYPES.EID_FITR) {
    const shawwal = resolveHijriMonthSpan(hijriYear, 10, {
      adjustmentDays,
      confirmations,
    });
    return {
      date: shawwal.startDate,
      dateStatus: shawwal.confirmed ? 'CONFIRMED' : 'EXPECTED',
      confirmationSource: shawwal.confirmationSource,
    };
  }

  const dhulHijjah = resolveHijriMonthSpan(hijriYear, 12, {
    adjustmentDays,
    confirmations,
  });
  return {
    date: addDaysISO(dhulHijjah.startDate, 9),
    dateStatus: dhulHijjah.confirmed ? 'CONFIRMED' : 'EXPECTED',
    confirmationSource: dhulHijjah.confirmationSource,
  };
};

const enrichSpecialDoc = (doc, settings, confirmations) => {
  const { date, dateStatus, confirmationSource } = deriveEidDate(
    doc.type,
    doc.hijriYear,
    {
      adjustmentDays: settings.hijriAdjustmentDays || 0,
      confirmations,
    }
  );

  return {
    _id: doc._id,
    type: doc.type,
    hijriYear: doc.hijriYear,
    status: doc.status,
    date,
    dateStatus,
    confirmationSource,
    sessions: doc.sessions || [],
    updatedAt: doc.updatedAt,
  };
};

export const listPublicSpecialTimings = async () => {
  const [settings, confirmations] = await Promise.all([
    PrayerSettings.getSettings(),
    getAllConfirmations(),
  ]);

  const { dateISO } = getTodayInfo(new Date(), settings.timezone);
  const currentHijri = resolveHijri(dateISO, {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  });

  const docs = await SpecialTiming.find({
    status: SPECIAL_TIMING_STATUSES.PUBLISHED,
    hijriYear: { $in: [currentHijri.year, currentHijri.year + 1] },
  })
    .sort({ hijriYear: 1, type: 1 })
    .lean();

  return docs.map((doc) => enrichSpecialDoc(doc, settings, confirmations));
};

export const getPublishedSpecialForDate = (
  dateISO,
  publishedSpecials = []
) => {
  const match = publishedSpecials.find((s) => s.date === dateISO);
  return match || null;
};

export const listAdminSpecialTimings = async () => {
  const [settings, confirmations] = await Promise.all([
    PrayerSettings.getSettings(),
    getAllConfirmations(),
  ]);

  const { dateISO } = getTodayInfo(new Date(), settings.timezone);
  const currentHijri = resolveHijri(dateISO, {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  });

  const docs = await SpecialTiming.find({
    hijriYear: { $gte: currentHijri.year - 1, $lte: currentHijri.year + 2 },
  })
    .sort({ hijriYear: 1, type: 1 })
    .lean();

  return {
    currentHijriYear: currentHijri.year,
    expectedDates: {
      [currentHijri.year]: {
        [SPECIAL_TIMING_TYPES.EID_FITR]: deriveEidDate(
          SPECIAL_TIMING_TYPES.EID_FITR,
          currentHijri.year,
          { adjustmentDays: settings.hijriAdjustmentDays || 0, confirmations }
        ),
        [SPECIAL_TIMING_TYPES.EID_ADHA]: deriveEidDate(
          SPECIAL_TIMING_TYPES.EID_ADHA,
          currentHijri.year,
          { adjustmentDays: settings.hijriAdjustmentDays || 0, confirmations }
        ),
      },
      [currentHijri.year + 1]: {
        [SPECIAL_TIMING_TYPES.EID_FITR]: deriveEidDate(
          SPECIAL_TIMING_TYPES.EID_FITR,
          currentHijri.year + 1,
          { adjustmentDays: settings.hijriAdjustmentDays || 0, confirmations }
        ),
        [SPECIAL_TIMING_TYPES.EID_ADHA]: deriveEidDate(
          SPECIAL_TIMING_TYPES.EID_ADHA,
          currentHijri.year + 1,
          { adjustmentDays: settings.hijriAdjustmentDays || 0, confirmations }
        ),
      },
    },
    items: docs.map((doc) => enrichSpecialDoc(doc, settings, confirmations)),
  };
};

export const upsertSpecialTiming = async (
  type,
  hijriYear,
  { status, sessions },
  actor,
  req = null
) => {
  const [settings, confirmations] = await Promise.all([
    PrayerSettings.getSettings(),
    getAllConfirmations(),
  ]);

  const eidDateInfo = deriveEidDate(type, hijriYear, {
    adjustmentDays: settings.hijriAdjustmentDays || 0,
    confirmations,
  });

  let calcDay = null;
  try {
    calcDay = await getDayCalc(settings, eidDateInfo.date, { enforceWindow: false });
  } catch {
    calcDay = null;
  }

  const sunriseWin = Number(settings.forbiddenWindows?.sunriseMinutes ?? 15);
  const errors = [];

  sessions.forEach((session, idx) => {
    const check = validateEidSession({
      time: session.time,
      calcDay,
      sunriseWindowMinutes: sunriseWin,
      date: eidDateInfo.date,
    });
    if (!check.valid) {
      errors.push({
        field: `sessions.${idx}.time`,
        message: check.message,
      });
    }
  });

  if (errors.length > 0) {
    throw ApiError.badRequest(errors[0].message, errors);
  }

  const doc = await SpecialTiming.findOneAndUpdate(
    { type, hijriYear },
    {
      $set: {
        status,
        sessions,
        updatedBy: actor?._id || actor?.id,
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.SPECIAL_TIMINGS_UPDATED,
    entityType: 'SpecialTiming',
    entityId: doc._id,
    metadata: { type, hijriYear, status, sessionCount: sessions.length },
  });

  return enrichSpecialDoc(doc.toJSON(), settings, confirmations);
};

export const deleteSpecialTiming = async (type, hijriYear, actor, req = null) => {
  const existing = await SpecialTiming.findOne({ type, hijriYear });
  if (!existing) {
    throw ApiError.notFound('Special timing entry not found');
  }

  const id = existing._id;
  await SpecialTiming.deleteOne({ _id: id });

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.SPECIAL_TIMINGS_DELETED,
    entityType: 'SpecialTiming',
    entityId: id,
    metadata: { type, hijriYear },
  });

  return { deleted: true, type, hijriYear };
};
