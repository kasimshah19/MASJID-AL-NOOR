import { AUDIT_ACTIONS } from '../config/constants.js';
import PrayerOverride from '../models/PrayerOverride.js';
import PrayerSettings from '../models/PrayerSettings.js';
import PrayerTime from '../models/PrayerTime.js';
import ApiError from '../utils/ApiError.js';
import { getTodayInfo } from '../utils/prayerSchedule.js';
import { addDaysISO, diffDaysISO } from '../lib/hijri.js';
import { resolveDay } from '../lib/prayerResolver.js';
import { validateDay } from '../lib/prayerRules.js';
import { recordAudit } from './audit.service.js';
import { getDayCalc } from './prayerCalc/prayerCalc.service.js';
import {
  hasCoordinatesConfigured,
  recordJamaatChangeNotices,
} from './prayerSettings.service.js';

const validateOverrideDatesAndRules = async ({
  prayer,
  dateFrom,
  dateTo,
  azaanTime,
  jamaatTime,
  excludeId = null,
}) => {
  const [settings, manualPrayers] = await Promise.all([
    PrayerSettings.getSettings(),
    PrayerTime.find().sort({ order: 1 }).lean(),
  ]);

  const { dateISO: todayISO } = getTodayInfo(new Date(), settings.timezone);
  const yesterdayISO = addDaysISO(todayISO, -1);

  if (dateFrom < yesterdayISO) {
    throw ApiError.badRequest(
      `Start date (${dateFrom}) cannot be earlier than yesterday (${yesterdayISO})`,
      [{ field: 'dateFrom', message: `Cannot be earlier than ${yesterdayISO}` }]
    );
  }

  // Overlap check for same prayer
  const overlapFilter = {
    prayer,
    dateFrom: { $lte: dateTo },
    dateTo: { $gte: dateFrom },
  };
  if (excludeId) {
    overlapFilter._id = { $ne: excludeId };
  }

  const existingOverlap = await PrayerOverride.findOne(overlapFilter).lean();
  if (existingOverlap) {
    throw ApiError.conflict(
      `An override for ${prayer} already overlaps dates ${existingOverlap.dateFrom} to ${existingOverlap.dateTo}`
    );
  }

  const spanDays = diffDaysISO(dateTo, dateFrom) + 1;
  const hasCoords = hasCoordinatesConfigured(settings);
  const allErrors = [];
  const allWarnings = [];

  for (let i = 0; i < spanDays; i += 1) {
    const curDate = addDaysISO(dateFrom, i);
    let calcDay = null;
    if (hasCoords) {
      calcDay = await getDayCalc(settings, curDate, { enforceWindow: false }).catch(
        () => null
      );
    }

    const candidateOverride = {
      prayer,
      dateFrom,
      dateTo,
      azaanTime: azaanTime || null,
      jamaatTime: jamaatTime || null,
    };

    const resolved = resolveDay(curDate, {
      settings,
      calcDay,
      manualPrayers,
      overrides: [candidateOverride],
    });

    const targetEntry = resolved.dailyPrayersAll.find((p) => p.name === prayer);
    const check = validateDay({
      date: curDate,
      prayers: targetEntry
        ? resolved.dailyPrayersAll
        : [],
      jummahSessions: [],
      calcDay,
      forbiddenWindows: settings.forbiddenWindows,
      isFriday: resolved.isFriday,
    });

    for (const err of check.errors) {
      if (err.field.startsWith(prayer) || err.field === prayer) {
        allErrors.push({
          field: err.field.endsWith('.azaanTime') ? 'azaanTime' : 'jamaatTime',
          message: err.message,
        });
      }
    }

    for (const warn of check.warnings) {
      if (warn.field.startsWith(prayer) || warn.field === prayer) {
        allWarnings.push({
          field: warn.field.endsWith('.azaanTime') ? 'azaanTime' : 'jamaatTime',
          message: warn.message,
        });
      }
    }
  }

  if (allErrors.length > 0) {
    throw ApiError.badRequest(allErrors[0].message, [allErrors[0]]);
  }

  // Deduplicate warnings cleanly
  const uniqueWarnings = [];
  const seen = new Set();
  for (const w of allWarnings) {
    const key = `${w.field}:${w.message}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueWarnings.push(w);
    }
  }

  return { warnings: uniqueWarnings, todayISO };
};

export const listOverrides = async ({
  page = 1,
  limit = 10,
  upcoming = 'true',
  prayer = null,
} = {}) => {
  const settings = await PrayerSettings.getSettings();
  const { dateISO: todayISO } = getTodayInfo(new Date(), settings.timezone);

  const filter = {};
  if (upcoming !== 'false') {
    filter.dateTo = { $gte: todayISO };
  }
  if (prayer) {
    filter.prayer = prayer;
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    PrayerOverride.find(filter)
      .sort({ dateFrom: 1, prayer: 1 })
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'name')
      .populate('updatedBy', 'name')
      .lean(),
    PrayerOverride.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    data: items.map((item) => ({
      ...item,
      createdBy: item.createdBy ? { _id: item.createdBy._id, name: item.createdBy.name } : null,
      updatedBy: item.updatedBy ? { _id: item.updatedBy._id, name: item.updatedBy.name } : null,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

export const createOverride = async (payload, actor, req = null) => {
  const { warnings, todayISO } = await validateOverrideDatesAndRules(payload);

  const actorId = actor?._id || actor?.id;
  const doc = await PrayerOverride.create({
    prayer: payload.prayer,
    dateFrom: payload.dateFrom,
    dateTo: payload.dateTo,
    azaanTime: payload.azaanTime || null,
    jamaatTime: payload.jamaatTime || null,
    reason: payload.reason,
    createdBy: actorId,
    updatedBy: actorId,
  });

  if (payload.jamaatTime && payload.dateFrom <= todayISO && todayISO <= payload.dateTo) {
    await recordJamaatChangeNotices([payload.prayer], {
      source: 'override',
      dateFrom: payload.dateFrom,
      dateTo: payload.dateTo,
    });
  }

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.PRAYERS_OVERRIDE_CREATED,
    entityType: 'PrayerOverride',
    entityId: doc._id,
    metadata: {
      prayer: doc.prayer,
      dateFrom: doc.dateFrom,
      dateTo: doc.dateTo,
    },
  });

  return {
    override: doc.toJSON(),
    warnings,
  };
};

export const updateOverride = async (id, patch, actor, req = null) => {
  const existing = await PrayerOverride.findById(id);
  if (!existing) {
    throw ApiError.notFound('Prayer override not found');
  }

  const merged = {
    prayer: patch.prayer ?? existing.prayer,
    dateFrom: patch.dateFrom ?? existing.dateFrom,
    dateTo: patch.dateTo ?? existing.dateTo,
    azaanTime: patch.azaanTime !== undefined ? patch.azaanTime : existing.azaanTime,
    jamaatTime: patch.jamaatTime !== undefined ? patch.jamaatTime : existing.jamaatTime,
    reason: patch.reason ?? existing.reason,
  };

  if (merged.dateFrom > merged.dateTo) {
    throw ApiError.badRequest('End date must be on or after start date', [
      { field: 'dateTo', message: 'End date must be on or after start date' },
    ]);
  }
  if (!merged.azaanTime && !merged.jamaatTime) {
    throw ApiError.badRequest('Provide at least an azaanTime or jamaatTime override', [
      { field: 'azaanTime', message: 'Provide at least an azaanTime or jamaatTime override' },
    ]);
  }

  const { warnings, todayISO } = await validateOverrideDatesAndRules({
    ...merged,
    excludeId: existing._id,
  });

  const changedFields = [];
  for (const key of ['prayer', 'dateFrom', 'dateTo', 'azaanTime', 'jamaatTime', 'reason']) {
    if (merged[key] !== existing[key]) {
      changedFields.push(key);
    }
  }

  if (changedFields.length === 0) {
    return { override: existing.toJSON(), warnings: [] };
  }

  const jamaatChanged =
    merged.jamaatTime !== existing.jamaatTime &&
    merged.dateFrom <= todayISO &&
    todayISO <= merged.dateTo;

  existing.prayer = merged.prayer;
  existing.dateFrom = merged.dateFrom;
  existing.dateTo = merged.dateTo;
  existing.azaanTime = merged.azaanTime;
  existing.jamaatTime = merged.jamaatTime;
  existing.reason = merged.reason;
  existing.updatedBy = actor?._id || actor?.id;
  await existing.save();

  if (jamaatChanged) {
    await recordJamaatChangeNotices([existing.prayer], {
      source: 'override',
      dateFrom: existing.dateFrom,
      dateTo: existing.dateTo,
    });
  }

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.PRAYERS_OVERRIDE_UPDATED,
    entityType: 'PrayerOverride',
    entityId: existing._id,
    metadata: {
      prayer: existing.prayer,
      changedFields,
    },
  });

  return {
    override: existing.toJSON(),
    warnings,
  };
};

export const deleteOverride = async (id, actor, req = null) => {
  const existing = await PrayerOverride.findById(id);
  if (!existing) {
    throw ApiError.notFound('Prayer override not found');
  }

  const info = {
    prayer: existing.prayer,
    dateFrom: existing.dateFrom,
    dateTo: existing.dateTo,
    hadJamaat: Boolean(existing.jamaatTime),
  };
  await PrayerOverride.deleteOne({ _id: existing._id });

  const settings = await PrayerSettings.getSettings();
  const { dateISO: todayISO } = getTodayInfo(new Date(), settings.timezone);
  if (info.hadJamaat && info.dateFrom <= todayISO && todayISO <= info.dateTo) {
    await recordJamaatChangeNotices([info.prayer], {
      source: 'override_deleted',
      dateFrom: info.dateFrom,
      dateTo: info.dateTo,
    });
  }

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.PRAYERS_OVERRIDE_DELETED,
    entityType: 'PrayerOverride',
    entityId: existing._id,
    metadata: {
      prayer: info.prayer,
      dateFrom: info.dateFrom,
      dateTo: info.dateTo,
    },
  });

  return { deleted: true, id };
};
