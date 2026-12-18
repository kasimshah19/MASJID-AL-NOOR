import env from '../config/env.js';
import {
  AUDIT_ACTIONS,
  DAILY_PRAYER_ORDER,
  JAMAAT_RULE_TYPES,
  PRAYER_MODES,
  PRAYERS,
} from '../config/constants.js';
import PrayerOverride from '../models/PrayerOverride.js';
import PrayerSettings, {
  computeVerificationFingerprint,
  isVerificationCurrentlyValid,
} from '../models/PrayerSettings.js';
import PrayerTime from '../models/PrayerTime.js';
import ApiError from '../utils/ApiError.js';
import { getTodayInfo } from '../utils/prayerSchedule.js';
import { emitJamaatChanged } from '../lib/events.js';
import { addDaysISO } from '../lib/hijri.js';
import { resolveDay } from '../lib/prayerResolver.js';
import { validateDay } from '../lib/prayerRules.js';
import { recordAudit } from './audit.service.js';
import {
  clearPrayerCalcMemoryCache,
  getDayCalc,
  getMonth,
} from './prayerCalc/prayerCalc.service.js';

const NOTICE_TTL_MS = 72 * 60 * 60 * 1000;
const NOTICE_CAP = 10;

export const hasCoordinatesConfigured = (settings) =>
  Number.isFinite(settings?.latitude) &&
  Number.isFinite(settings?.longitude) &&
  Boolean(settings?.timezone);

/**
 * Startup verification: production fails fast unless migration 002 created PrayerSettings.
 */
export const verifyPrayerSettingsAtStartup = async () => {
  const existing = await PrayerSettings.findOne({ singletonKey: 'DEFAULT' }).lean();
  if (!existing) {
    if (env.isProd) {
      throw new Error('Missing PrayerSettings singleton. Run npm run migrate:up');
    }
    return PrayerSettings.getSettings();
  }
  return existing;
};

/**
 * Filter notices younger than 72 hours for public display.
 */
export const getActiveNotices = (settings, now = new Date()) => {
  const cutoff = now.getTime() - NOTICE_TTL_MS;
  const list = Array.isArray(settings?.changeNotices) ? settings.changeNotices : [];
  return list
    .filter((n) => n?.at && new Date(n.at).getTime() >= cutoff)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .map((n) => ({
      prayer: n.prayer,
      kind: n.kind,
      at: new Date(n.at).toISOString(),
    }));
};

/**
 * Record in-app "Jamaat changed" notices capped at 10 entries + emit internal event hook.
 */
export const recordJamaatChangeNotices = async (
  prayersChanged = [],
  { source = 'manual', dateFrom = null, dateTo = null } = {}
) => {
  if (!Array.isArray(prayersChanged) || prayersChanged.length === 0) return;

  const settings = await PrayerSettings.getSettings();
  const now = new Date();
  const cutoff = now.getTime() - NOTICE_TTL_MS;

  const fresh = (settings.changeNotices || []).filter(
    (n) => n?.at && new Date(n.at).getTime() >= cutoff && !prayersChanged.includes(n.prayer)
  );

  const appended = prayersChanged.map((prayer) => ({
    prayer,
    kind: 'jamaat_changed',
    at: now,
  }));

  settings.changeNotices = [...fresh, ...appended].slice(-NOTICE_CAP);
  await settings.save();

  emitJamaatChanged({
    prayers: prayersChanged,
    source,
    dateFrom,
    dateTo,
  });
};

/**
 * Serialize PrayerSettings for admin UI without exposing the internal verification fingerprint hash.
 */
export const formatAdminPrayerSettings = (doc) => {
  const obj = typeof doc?.toJSON === 'function' ? doc.toJSON() : { ...doc };
  const valid = isVerificationCurrentlyValid(doc);

  return {
    ...obj,
    verification: {
      verified: Boolean(obj.verification?.verified),
      valid,
      verifiedBy: obj.verification?.verifiedBy || null,
      verifiedByName: obj.verification?.verifiedByName || '',
      verifiedAt: obj.verification?.verifiedAt || null,
      note: obj.verification?.note || '',
    },
  };
};

export const getAdminPrayerSettings = async () => {
  const settings = await PrayerSettings.getSettings();
  return formatAdminPrayerSettings(settings);
};

const buildMergedDraftSettings = (currentDoc, patch = {}) => {
  const current =
    typeof currentDoc?.toObject === 'function'
      ? currentDoc.toObject()
      : JSON.parse(JSON.stringify(currentDoc));

  const next = {
    ...current,
    ...(patch.latitude !== undefined ? { latitude: patch.latitude } : {}),
    ...(patch.longitude !== undefined ? { longitude: patch.longitude } : {}),
    ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
    ...(patch.calcMethod !== undefined ? { calcMethod: patch.calcMethod } : {}),
    ...(patch.school !== undefined ? { school: patch.school } : {}),
    ...(patch.hijriAdjustmentDays !== undefined
      ? { hijriAdjustmentDays: patch.hijriAdjustmentDays }
      : {}),
    ...(patch.jummahExtraSessions !== undefined
      ? { jummahExtraSessions: patch.jummahExtraSessions }
      : {}),
    azaanOffsets: {
      ...(current.azaanOffsets || {}),
      ...(patch.azaanOffsets || {}),
    },
    forbiddenWindows: {
      ...(current.forbiddenWindows || {}),
      ...(patch.forbiddenWindows || {}),
    },
    ramadan: {
      ...(current.ramadan || {}),
      ...(patch.ramadan || {}),
    },
    jamaatRules: { ...(current.jamaatRules || {}) },
  };

  if (patch.jamaatRules) {
    for (const key of DAILY_PRAYER_ORDER) {
      if (patch.jamaatRules[key]) {
        next.jamaatRules[key] = {
          ...(current.jamaatRules?.[key] || {}),
          ...patch.jamaatRules[key],
        };
      }
    }
  }

  return next;
};

const validateSettingsDraftAgainstRules = async (draftSettings, daysCount = 7) => {
  const [manualPrayers, todayInfo] = await Promise.all([
    PrayerTime.find().sort({ order: 1 }).lean(),
    Promise.resolve(getTodayInfo(new Date(), draftSettings.timezone || env.tz)),
  ]);

  const errors = [];
  const warnings = [];
  const hasCoords = hasCoordinatesConfigured(draftSettings);
  const startDate = todayInfo.dateISO;
  const endDate = addDaysISO(startDate, daysCount - 1);

  const overrides = await PrayerOverride.find({
    dateFrom: { $lte: endDate },
    dateTo: { $gte: startDate },
  }).lean();

  const resolvedPreview = [];

  for (let i = 0; i < daysCount; i += 1) {
    const dateISO = addDaysISO(startDate, i);
    let calcDay = null;
    if (hasCoords) {
      try {
        calcDay = await getDayCalc(draftSettings, dateISO, { enforceWindow: false });
      } catch {
        calcDay = null;
      }
    }

    const dayResolved = resolveDay(dateISO, {
      settings: draftSettings,
      calcDay,
      manualPrayers,
      overrides,
    });

    const isAuto = draftSettings.mode === PRAYER_MODES.AUTO;
    const check = validateDay({
      date: dateISO,
      prayers: isAuto
        ? dayResolved.dailyPrayersAll
        : dayResolved.dailyPrayersAll.map((p) => ({
            ...p,
            azaanTime: manualPrayers.find((m) => m.name === p.name)?.azaanTime || p.azaanTime,
            jamaatTime:
              draftSettings.jamaatRules?.[p.name]?.type === JAMAAT_RULE_TYPES.FIXED &&
              draftSettings.jamaatRules?.[p.name]?.fixedTime
                ? draftSettings.jamaatRules[p.name].fixedTime
                : p.jamaatTime,
          })),
      jummahSessions: dayResolved.jummahSessions,
      calcDay: isAuto || draftSettings.jummahExtraSessions?.length ? calcDay : null,
      forbiddenWindows: draftSettings.forbiddenWindows,
      isFriday: dayResolved.isFriday,
    });

    if (isAuto) {
      errors.push(...check.errors);
    } else if (draftSettings.jummahExtraSessions?.length && dayResolved.isFriday) {
      // Even in MANUAL mode, extra Jumu'ah sessions must satisfy Rule 4 when Friday Dhuhr is known
      const jummahErrors = check.errors.filter((e) => e.field.startsWith('jummah') || e.field.startsWith('JUMMAH'));
      errors.push(...jummahErrors);
    }

    warnings.push(...check.warnings);
    resolvedPreview.push(dayResolved);
  }

  // Deduplicate warnings by field + message pattern for clean UI display
  const uniqueWarnings = [];
  const seenW = new Set();
  for (const w of warnings) {
    const key = `${w.field}:${w.message}`;
    if (!seenW.has(key)) {
      seenW.add(key);
      uniqueWarnings.push(w);
    }
  }

  return { errors, warnings: uniqueWarnings, resolvedPreview };
};

export const updatePrayerSettings = async (patch, actor, req = null) => {
  const settings = await PrayerSettings.getSettings();
  const prevObj = settings.toObject();
  const merged = buildMergedDraftSettings(settings, patch);

  const changedFields = [];
  const topKeys = [
    'latitude',
    'longitude',
    'timezone',
    'calcMethod',
    'school',
    'hijriAdjustmentDays',
  ];
  for (const k of topKeys) {
    if (patch[k] !== undefined && patch[k] !== prevObj[k]) {
      changedFields.push(k);
    }
  }
  for (const nestedKey of [
    'azaanOffsets',
    'jamaatRules',
    'jummahExtraSessions',
    'ramadan',
    'forbiddenWindows',
  ]) {
    if (
      patch[nestedKey] !== undefined &&
      JSON.stringify(merged[nestedKey]) !== JSON.stringify(prevObj[nestedKey])
    ) {
      changedFields.push(nestedKey);
    }
  }

  if (changedFields.length === 0) {
    return {
      settings: formatAdminPrayerSettings(settings),
      warnings: [],
      verificationInvalidated: false,
    };
  }

  const { errors, warnings } = await validateSettingsDraftAgainstRules(merged, 7);
  if (errors.length > 0) {
    throw ApiError.badRequest(errors[0].message, errors);
  }

  const oldFingerprint = computeVerificationFingerprint(prevObj);
  const newFingerprint = computeVerificationFingerprint(merged);
  let verificationInvalidated = false;

  if (oldFingerprint !== newFingerprint && settings.verification?.verified) {
    settings.verification.verified = false;
    verificationInvalidated = true;
  }

  // Detect changed jamaat rules while in AUTO mode to push jamaat_changed notices
  const changedJamaatPrayers = [];
  if (settings.mode === PRAYER_MODES.AUTO && patch.jamaatRules) {
    for (const prayerName of DAILY_PRAYER_ORDER) {
      if (
        patch.jamaatRules[prayerName] &&
        JSON.stringify(merged.jamaatRules[prayerName]) !==
          JSON.stringify(prevObj.jamaatRules?.[prayerName])
      ) {
        changedJamaatPrayers.push(prayerName);
      }
    }
  }

  settings.latitude = merged.latitude;
  settings.longitude = merged.longitude;
  settings.timezone = merged.timezone;
  settings.calcMethod = merged.calcMethod;
  settings.school = merged.school;
  settings.azaanOffsets = merged.azaanOffsets;
  settings.jamaatRules = merged.jamaatRules;
  settings.jummahExtraSessions = merged.jummahExtraSessions;
  settings.ramadan = merged.ramadan;
  settings.forbiddenWindows = merged.forbiddenWindows;
  settings.hijriAdjustmentDays = merged.hijriAdjustmentDays;
  settings.updatedBy = actor?._id || actor?.id;

  await settings.save();

  if (
    changedFields.some((f) =>
      ['latitude', 'longitude', 'timezone', 'calcMethod', 'school'].includes(f)
    )
  ) {
    clearPrayerCalcMemoryCache();
  }

  if (changedJamaatPrayers.length > 0) {
    await recordJamaatChangeNotices(changedJamaatPrayers, { source: 'rule' });
  }

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.PRAYERS_SETTINGS_UPDATED,
    entityType: 'PrayerSettings',
    entityId: settings._id,
    metadata: { changedFields, verificationInvalidated },
  });

  const refreshed = await PrayerSettings.getSettings();
  return {
    settings: formatAdminPrayerSettings(refreshed),
    warnings,
    verificationInvalidated,
  };
};

export const verifyPrayerSettings = async ({ note = '' }, actor, req = null) => {
  const settings = await PrayerSettings.getSettings();
  if (!hasCoordinatesConfigured(settings)) {
    throw ApiError.badRequest(
      'Masjid latitude, longitude, and timezone must be set before verification'
    );
  }

  const fingerprint = computeVerificationFingerprint(settings);
  settings.verification = {
    verified: true,
    verifiedBy: actor?._id || actor?.id,
    verifiedByName: actor?.name || 'Imam',
    verifiedAt: new Date(),
    note: note || '',
    fingerprint,
  };
  settings.updatedBy = actor?._id || actor?.id;
  await settings.save();

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.PRAYERS_SETTINGS_VERIFIED,
    entityType: 'PrayerSettings',
    entityId: settings._id,
    metadata: {
      calcMethod: settings.calcMethod,
      school: settings.school,
      noteLength: (note || '').length,
    },
  });

  return {
    settings: formatAdminPrayerSettings(settings),
  };
};

export const switchPrayerMode = async (targetMode, actor, req = null) => {
  const settings = await PrayerSettings.getSettings();
  const prevMode = settings.mode;

  if (prevMode === targetMode) {
    return { settings: formatAdminPrayerSettings(settings) };
  }

  if (targetMode === PRAYER_MODES.AUTO) {
    if (!hasCoordinatesConfigured(settings)) {
      throw ApiError.conflict(
        'Coordinates and timezone must be configured before enabling automatic mode'
      );
    }

    if (!isVerificationCurrentlyValid(settings)) {
      throw ApiError.conflict(
        'Calculation settings must be verified by the Imam first'
      );
    }

    const { dateISO } = getTodayInfo(new Date(), settings.timezone);
    const [curYear, curMonth] = dateISO.split('-').map(Number);
    // Require calculation to succeed for the current month before entering AUTO mode
    await getMonth(settings, curYear, curMonth, { enforceWindow: false });

    const autoPreviewDraft = {
      ...settings.toObject(),
      mode: PRAYER_MODES.AUTO,
    };
    const { errors } = await validateSettingsDraftAgainstRules(autoPreviewDraft, 7);
    if (errors.length > 0) {
      throw ApiError.badRequest(errors[0].message, errors);
    }
  }

  settings.mode = targetMode;
  settings.updatedBy = actor?._id || actor?.id;
  await settings.save();

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.PRAYERS_MODE_CHANGED,
    entityType: 'PrayerSettings',
    entityId: settings._id,
    metadata: { fromMode: prevMode, toMode: targetMode },
  });

  return {
    settings: formatAdminPrayerSettings(settings),
  };
};

export const previewPrayerSettings = async ({
  draft = {},
  fromDate = null,
  days = 7,
} = {}) => {
  const currentSettings = await PrayerSettings.getSettings();
  const draftSettings = buildMergedDraftSettings(currentSettings, draft);
  draftSettings.mode = PRAYER_MODES.AUTO;

  const manualPrayers = await PrayerTime.find().sort({ order: 1 }).lean();
  const startDate =
    fromDate || getTodayInfo(new Date(), draftSettings.timezone || env.tz).dateISO;
  const endDate = addDaysISO(startDate, days - 1);

  const overrides = await PrayerOverride.find({
    dateFrom: { $lte: endDate },
    dateTo: { $gte: startDate },
  }).lean();

  const resolvedDays = [];
  const currentDays = [];
  const errors = [];
  const warnings = [];

  for (let i = 0; i < days; i += 1) {
    const dateISO = addDaysISO(startDate, i);
    const [draftCalc, currentCalc] = await Promise.all([
      getDayCalc(draftSettings, dateISO, { enforceWindow: false }).catch(() => null),
      getDayCalc(currentSettings, dateISO, { enforceWindow: false }).catch(() => null),
    ]);

    const draftResolved = resolveDay(dateISO, {
      settings: draftSettings,
      calcDay: draftCalc,
      manualPrayers,
      overrides,
    });

    const currentResolved = resolveDay(dateISO, {
      settings: currentSettings,
      calcDay: currentCalc,
      manualPrayers,
      overrides,
    });

    const check = validateDay({
      date: dateISO,
      prayers: draftResolved.dailyPrayersAll,
      jummahSessions: draftResolved.jummahSessions,
      calcDay: draftCalc,
      forbiddenWindows: draftSettings.forbiddenWindows,
      isFriday: draftResolved.isFriday,
    });

    errors.push(...check.errors);
    warnings.push(...check.warnings);
    resolvedDays.push(draftResolved);
    currentDays.push(currentResolved);
  }

  return {
    days: resolvedDays,
    currentDays,
    errors,
    warnings,
  };
};
