import {
  DAILY_PRAYER_ORDER,
  JAMAAT_RULE_TYPES,
  PRAYER_MODES,
  PRAYERS,
} from '../config/constants.js';
import {
  addMinutesHHmm,
  minutesToHHmm,
  roundMinutesUp,
  toMinutes,
  validateDay,
} from './prayerRules.js';

const WEEKDAY_NAMES = Object.freeze(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);

const CALC_FIELD_BY_PRAYER = Object.freeze({
  [PRAYERS.FAJR]: 'fajr',
  [PRAYERS.ZUHR]: 'dhuhr',
  [PRAYERS.ASR]: 'asr',
  [PRAYERS.MAGHRIB]: 'maghrib',
  [PRAYERS.ISHA]: 'isha',
});

const getDateMeta = (dateISO) => {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dayIndex = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
  const weekday = WEEKDAY_NAMES[dayIndex];
  return {
    weekday,
    weekdayIndex: dayIndex,
    isFriday: dayIndex === 5,
  };
};

const computeBaseJumaahSessions = (manualMap, settings) => {
  const primary = manualMap.get(PRAYERS.JUMMAH);
  const sessions = [];

  if (primary) {
    sessions.push({
      label: "Jumu'ah Khutbah & Jamaat",
      azaanTime: primary.azaanTime,
      khutbahTime: primary.khutbahTime || primary.azaanTime,
      jamaatTime: primary.jamaatTime,
      source: 'manual',
    });
  }

  const extras = Array.isArray(settings?.jummahExtraSessions)
    ? settings.jummahExtraSessions
    : [];
  for (const extra of extras) {
    if (extra?.azaanTime && extra?.jamaatTime) {
      sessions.push({
        label: extra.label || "Jumu'ah",
        azaanTime: extra.azaanTime,
        khutbahTime: extra.khutbahTime || extra.azaanTime,
        jamaatTime: extra.jamaatTime,
        source: 'manual',
      });
    }
  }

  return sessions;
};

/**
 * Resolve one calendar date cleanly using:
 *   priority per field: override > (AUTO: calculated + offset / jamaatRule) > manual PrayerTime.
 * Never mutates inputs and never throws on stored invalid values (surfaces them in `warnings`).
 */
export const resolveDay = (
  dateISO,
  {
    settings = {},
    calcDay = null,
    manualPrayers = [],
    overrides = [],
    special = null,
    hijri = null,
  } = {}
) => {
  const { weekday, weekdayIndex, isFriday } = getDateMeta(dateISO);
  const mode = settings?.mode || PRAYER_MODES.MANUAL;

  const manualMap = new Map(
    (Array.isArray(manualPrayers) ? manualPrayers : []).map((p) => [p.name, p])
  );

  const overrideMap = new Map();
  for (const ov of Array.isArray(overrides) ? overrides : []) {
    if (ov && ov.dateFrom <= dateISO && dateISO <= ov.dateTo) {
      overrideMap.set(ov.prayer, ov);
    }
  }

  const resolvedFive = [];

  for (let i = 0; i < DAILY_PRAYER_ORDER.length; i += 1) {
    const name = DAILY_PRAYER_ORDER[i];
    const manual = manualMap.get(name);
    const override = overrideMap.get(name);

    let azaanTime = manual?.azaanTime || '00:00';
    let jamaatTime = manual?.jamaatTime || '00:00';
    let source = 'manual';

    if (mode === PRAYER_MODES.AUTO && calcDay) {
      const calcStart = calcDay[CALC_FIELD_BY_PRAYER[name]];
      const offsetMin = Number(settings?.azaanOffsets?.[name] ?? 0);
      const computedAzaan = addMinutesHHmm(calcStart, offsetMin);
      if (computedAzaan) {
        azaanTime = computedAzaan;
        source = 'calculated';
      }

      const rule = settings?.jamaatRules?.[name];
      if (rule?.type === JAMAAT_RULE_TYPES.OFFSET) {
        const azaanMin = toMinutes(azaanTime);
        if (azaanMin !== null) {
          const target = roundMinutesUp(
            azaanMin + Number(rule.offsetMinutes ?? 0),
            Number(rule.roundUpTo ?? 1)
          );
          jamaatTime = minutesToHHmm(target);
        }
      } else if (rule?.fixedTime) {
        jamaatTime = rule.fixedTime;
      }
    }

    let overridden = false;
    if (override) {
      if (override.azaanTime) {
        azaanTime = override.azaanTime;
        overridden = true;
      }
      if (override.jamaatTime) {
        jamaatTime = override.jamaatTime;
        overridden = true;
      }
      if (overridden) {
        source = 'override';
      }
    }

    resolvedFive.push({
      name,
      azaanTime,
      jamaatTime,
      source,
      overridden,
      overrideReason: overridden ? override.reason || null : null,
      order: i + 1,
    });
  }

  const jummahSessionsAll = computeBaseJumaahSessions(manualMap, settings);
  const mainJummah = jummahSessionsAll[0] || manualMap.get(PRAYERS.JUMMAH) || null;

  // Replace ZUHR with main Jumu'ah session on Fridays in the day schedule
  const prayers = resolvedFive.map((p) => {
    if (isFriday && p.name === PRAYERS.ZUHR && mainJummah) {
      return {
        name: PRAYERS.JUMMAH,
        azaanTime: mainJummah.azaanTime,
        khutbahTime: mainJummah.khutbahTime || null,
        jamaatTime: mainJummah.jamaatTime,
        source: 'manual',
        overridden: false,
        overrideReason: null,
        order: 6,
      };
    }
    return p;
  });

  const sunrise = calcDay?.sunrise || null;
  const sunset = calcDay?.maghrib || null;

  const fw = settings?.forbiddenWindows || {};
  const sunriseWinMin = Number(fw.sunriseMinutes ?? 15);
  const zawalWinMin = Number(fw.zawalMinutes ?? 10);
  const sunsetWinMin = Number(fw.sunsetMinutes ?? 20);

  const ishraqStart = sunrise ? addMinutesHHmm(sunrise, sunriseWinMin) : null;
  const zawalStart = calcDay?.dhuhr ? addMinutesHHmm(calcDay.dhuhr, -zawalWinMin) : null;
  const sunsetForbiddenStart = calcDay?.maghrib
    ? addMinutesHHmm(calcDay.maghrib, -sunsetWinMin)
    : null;

  const forbiddenWindows = calcDay
    ? {
        label: 'Approximate windows, verify with Imam',
        afterSunrise: {
          start: sunrise,
          end: ishraqStart,
          minutes: sunriseWinMin,
        },
        beforeDhuhr: {
          start: zawalStart,
          end: calcDay.dhuhr,
          minutes: zawalWinMin,
        },
        beforeSunset: {
          start: sunsetForbiddenStart,
          end: sunset,
          minutes: sunsetWinMin,
        },
      }
    : null;

  const ramadanCfg = settings?.ramadan || {};
  const fajrOv = overrideMap.get(PRAYERS.FAJR);
  const maghribOv = overrideMap.get(PRAYERS.MAGHRIB);
  const sehriBase =
    fajrOv?.azaanTime || calcDay?.fajr || manualMap.get(PRAYERS.FAJR)?.azaanTime || null;
  const iftarBase =
    maghribOv?.azaanTime ||
    calcDay?.maghrib ||
    manualMap.get(PRAYERS.MAGHRIB)?.azaanTime ||
    null;

  const sehriEnd = sehriBase
    ? addMinutesHHmm(sehriBase, -Number(ramadanCfg.sehriPrecautionMinutes ?? 0))
    : null;
  const iftar = iftarBase
    ? addMinutesHHmm(iftarBase, Number(ramadanCfg.iftarOffsetMinutes ?? 0))
    : null;

  const isRamadan = hijri?.month === 9;
  const taraweeh = isRamadan
    ? {
        time: ramadanCfg.taraweehTime || null,
        rakats: ramadanCfg.taraweehRakats || null,
      }
    : null;

  const checkResult = validateDay({
    date: dateISO,
    prayers: resolvedFive,
    jummahSessions: isFriday ? jummahSessionsAll : [],
    calcDay,
    forbiddenWindows: fw,
    isFriday,
  });

  const warnings = [
    ...checkResult.errors.map((e) => ({ ...e, severity: 'warning' })),
    ...checkResult.warnings.map((w) => ({ ...w, severity: 'warning' })),
  ];

  return {
    date: dateISO,
    weekday,
    weekdayIndex,
    isFriday,
    hijri,
    prayers,
    dailyPrayersAll: resolvedFive,
    sunrise,
    sunset,
    ishraqStart,
    zawalStart,
    forbiddenWindows,
    jummahSessions: isFriday ? jummahSessionsAll : [],
    sehriEnd,
    iftar,
    taraweeh,
    special: special || null,
    calcSource: calcDay?.source || null,
    warnings,
  };
};
