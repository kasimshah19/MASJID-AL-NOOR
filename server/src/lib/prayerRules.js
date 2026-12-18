import { DAILY_PRAYER_ORDER, PRAYERS, TIME_24H_REGEX } from '../config/constants.js';

export const toMinutes = (hhmm) => {
  if (typeof hhmm !== 'string' || !TIME_24H_REGEX.test(hhmm)) return null;
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

export const minutesToHHmm = (totalMinutes) => {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hours = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mins = String(clamped % 60).padStart(2, '0');
  return `${hours}:${mins}`;
};

export const addMinutesHHmm = (hhmm, deltaMinutes) => {
  const base = toMinutes(hhmm);
  if (base === null) return null;
  const sum = base + Number(deltaMinutes || 0);
  if (sum < 0 || sum > 23 * 60 + 59) return null;
  return minutesToHHmm(sum);
};

/**
 * Round minutes UP to the next step (1, 5, or 10). If already aligned on a multiple, keep unchanged.
 */
export const roundMinutesUp = (totalMinutes, step = 1) => {
  const safeStep = step === 5 || step === 10 ? step : 1;
  return Math.ceil(totalMinutes / safeStep) * safeStep;
};

/**
 * Round wall-clock hour/minute/second fraction UP to next minute for prayer start safety (Rule 6).
 */
export const roundSecondsFractionUp = (hours, minutes, seconds = 0) => {
  const base = hours * 60 + minutes + (seconds > 0 ? 1 : 0);
  return minutesToHHmm(base);
};

/**
 * Round wall-clock hour/minute/second fraction DOWN for sunrise / sehri safety (Rule 6).
 */
export const roundSecondsFractionDown = (hours, minutes) =>
  minutesToHHmm(hours * 60 + minutes);

const CALC_START_FIELD = Object.freeze({
  [PRAYERS.FAJR]: 'fajr',
  [PRAYERS.ZUHR]: 'dhuhr',
  [PRAYERS.ASR]: 'asr',
  [PRAYERS.MAGHRIB]: 'maghrib',
  [PRAYERS.ISHA]: 'isha',
});

const PRAYER_DISPLAY_NAMES = Object.freeze({
  [PRAYERS.FAJR]: 'Fajr',
  [PRAYERS.ZUHR]: 'Zuhr',
  [PRAYERS.ASR]: 'Asr',
  [PRAYERS.MAGHRIB]: 'Maghrib',
  [PRAYERS.ISHA]: 'Isha',
  [PRAYERS.JUMMAH]: "Jumu'ah",
});

/**
 * Shared Islamic Correctness Rules 1–5 validator.
 * Used across manual updates, date overrides, jamaat rules, Jumu'ah extra sessions, and schedule previews.
 *
 * Returns { errors: [{ field, message }], warnings: [{ field, message }] }.
 */
export const validateDay = ({
  date = null,
  prayers = [],
  jummahSessions = [],
  calcDay = null,
  forbiddenWindows = {},
  isFriday = false,
} = {}) => {
  const errors = [];
  const warnings = [];
  const dateSuffix = date ? ` on ${date}` : '';

  const prayerMap = new Map(
    (Array.isArray(prayers) ? prayers : []).map((p) => [p.name, p])
  );

  const sunriseMin = calcDay ? toMinutes(calcDay.sunrise) : null;
  const dhuhrMin = calcDay ? toMinutes(calcDay.dhuhr) : null;
  const asrCalcMin = calcDay ? toMinutes(calcDay.asr) : null;
  const maghribCalcMin = calcDay ? toMinutes(calcDay.maghrib) : null;
  const ishaCalcMin = calcDay ? toMinutes(calcDay.isha) : null;

  const asrAzaanMin = toMinutes(prayerMap.get(PRAYERS.ASR)?.azaanTime) ?? asrCalcMin;
  const maghribAzaanMin =
    toMinutes(prayerMap.get(PRAYERS.MAGHRIB)?.azaanTime) ?? maghribCalcMin;
  const ishaAzaanMin =
    toMinutes(prayerMap.get(PRAYERS.ISHA)?.azaanTime) ?? ishaCalcMin;

  for (const name of DAILY_PRAYER_ORDER) {
    const entry = prayerMap.get(name);
    if (!entry) continue;

    const label = PRAYER_DISPLAY_NAMES[name] || name;
    const azaanMin = toMinutes(entry.azaanTime);
    const jamaatMin = toMinutes(entry.jamaatTime);

    if (azaanMin === null || jamaatMin === null) {
      errors.push({
        field: name,
        message: `${label} times must be in valid 24-hour HH:mm format${dateSuffix}`,
      });
      continue;
    }

    // Rule 3: jamaat >= azaan
    if (jamaatMin < azaanMin) {
      errors.push({
        field: `${name}.jamaatTime`,
        message: `${label} jamaat time (${entry.jamaatTime}) cannot be earlier than azaan (${entry.azaanTime})${dateSuffix}`,
      });
    }

    // Rule 1: azaan can never be earlier than calculated start when calcDay exists
    const calcField = CALC_START_FIELD[name];
    const calcStartStr = calcDay?.[calcField];
    const calcStartMin = toMinutes(calcStartStr);
    if (calcStartMin !== null && azaanMin < calcStartMin) {
      errors.push({
        field: `${name}.azaanTime`,
        message: `${label} azaan (${entry.azaanTime}) cannot be earlier than its calculated start (${calcStartStr})${dateSuffix}`,
      });
    }

    // Rule 3 boundary checks against calculated/next-prayer windows
    if (name === PRAYERS.FAJR && sunriseMin !== null) {
      if (jamaatMin >= sunriseMin) {
        errors.push({
          field: `${name}.jamaatTime`,
          message: `Fajr jamaat (${entry.jamaatTime}) must be before sunrise (${calcDay.sunrise})${dateSuffix}`,
        });
      } else if (sunriseMin - jamaatMin <= 10) {
        warnings.push({
          field: `${name}.jamaatTime`,
          message: `Fajr jamaat (${entry.jamaatTime}) is within 10 minutes of sunrise (${calcDay.sunrise})${dateSuffix}`,
        });
      }
    }

    if (name === PRAYERS.ZUHR && !(isFriday && jummahSessions.length > 0)) {
      if (asrAzaanMin !== null && jamaatMin >= asrAzaanMin) {
        errors.push({
          field: `${name}.jamaatTime`,
          message: `Zuhr jamaat (${entry.jamaatTime}) must be earlier than Asr azaan (${minutesToHHmm(asrAzaanMin)})${dateSuffix}`,
        });
      }
    }

    if (name === PRAYERS.ASR) {
      if (maghribAzaanMin !== null && jamaatMin >= maghribAzaanMin) {
        errors.push({
          field: `${name}.jamaatTime`,
          message: `Asr jamaat (${entry.jamaatTime}) must be earlier than sunset/Maghrib (${minutesToHHmm(maghribAzaanMin)})${dateSuffix}`,
        });
      } else if (maghribCalcMin !== null) {
        const preSunsetWindow = Number(forbiddenWindows?.sunsetMinutes ?? 20);
        if (maghribCalcMin - jamaatMin <= preSunsetWindow) {
          warnings.push({
            field: `${name}.jamaatTime`,
            message: `Asr jamaat (${entry.jamaatTime}) falls inside the pre-sunset makruh window (${preSunsetWindow}m before ${calcDay.maghrib})${dateSuffix}`,
          });
        }
      }
    }

    if (name === PRAYERS.MAGHRIB && ishaAzaanMin !== null) {
      if (jamaatMin >= ishaAzaanMin) {
        errors.push({
          field: `${name}.jamaatTime`,
          message: `Maghrib jamaat (${entry.jamaatTime}) must be earlier than Isha azaan (${minutesToHHmm(ishaAzaanMin)})${dateSuffix}`,
        });
      }
    }
  }

  // Rule 4: Validate all Jumu'ah sessions (main session + extras)
  const allJummah = [...(Array.isArray(jummahSessions) ? jummahSessions : [])];
  if (allJummah.length === 0 && prayerMap.has(PRAYERS.JUMMAH)) {
    allJummah.push(prayerMap.get(PRAYERS.JUMMAH));
  }

  allJummah.forEach((session, idx) => {
    const label = session?.label || `Jumu'ah Session ${idx + 1}`;
    const fieldPrefix = idx === 0 ? PRAYERS.JUMMAH : `jummahExtraSessions.${idx - 1}`;
    const aMin = toMinutes(session?.azaanTime);
    const kMin = session?.khutbahTime ? toMinutes(session.khutbahTime) : null;
    const jMin = toMinutes(session?.jamaatTime);

    if (aMin === null || jMin === null) {
      errors.push({
        field: fieldPrefix,
        message: `${label} times must be in valid 24-hour HH:mm format${dateSuffix}`,
      });
      return;
    }

    if (kMin !== null && kMin < aMin) {
      errors.push({
        field: `${fieldPrefix}.khutbahTime`,
        message: `${label} khutbah (${session.khutbahTime}) cannot be earlier than azaan (${session.azaanTime})${dateSuffix}`,
      });
    }

    const minBeforeJamaat = kMin !== null ? kMin : aMin;
    if (jMin < minBeforeJamaat) {
      errors.push({
        field: `${fieldPrefix}.jamaatTime`,
        message: `${label} jamaat (${session.jamaatTime}) cannot be earlier than ${kMin !== null ? 'khutbah' : 'azaan'}${dateSuffix}`,
      });
    }

    if (dhuhrMin !== null) {
      if (aMin < dhuhrMin) {
        errors.push({
          field: `${fieldPrefix}.azaanTime`,
          message: `${label} azaan (${session.azaanTime}) must be at or after zawal/Dhuhr (${calcDay.dhuhr})${dateSuffix}`,
        });
      }
      if (kMin !== null && kMin < dhuhrMin) {
        errors.push({
          field: `${fieldPrefix}.khutbahTime`,
          message: `${label} khutbah (${session.khutbahTime}) must be at or after zawal/Dhuhr (${calcDay.dhuhr})${dateSuffix}`,
        });
      }
      if (jMin < dhuhrMin) {
        errors.push({
          field: `${fieldPrefix}.jamaatTime`,
          message: `${label} jamaat (${session.jamaatTime}) must be at or after zawal/Dhuhr (${calcDay.dhuhr})${dateSuffix}`,
        });
      }
    }

    if (asrAzaanMin !== null) {
      if (aMin >= asrAzaanMin || (kMin !== null && kMin >= asrAzaanMin) || jMin >= asrAzaanMin) {
        errors.push({
          field: `${fieldPrefix}.jamaatTime`,
          message: `${label} must finish before Asr azaan (${minutesToHHmm(asrAzaanMin)})${dateSuffix}`,
        });
      }
    }
  });

  return { errors, warnings };
};

/**
 * Rule 5: Eid sessions have no azaan/iqamah and must fall between sunrise + forbidden sunrise window and Dhuhr.
 */
export const validateEidSession = ({ time, calcDay, sunriseWindowMinutes = 15, date = null }) => {
  const timeMin = toMinutes(time);
  if (timeMin === null) {
    return { valid: false, message: 'Eid prayer time must be in 24-hour HH:mm format' };
  }
  if (!calcDay) {
    return { valid: true };
  }

  const sunriseMin = toMinutes(calcDay.sunrise);
  const dhuhrMin = toMinutes(calcDay.dhuhr);
  const earliestMin = sunriseMin + Number(sunriseWindowMinutes || 15);
  const dateSuffix = date ? ` on ${date}` : '';

  if (timeMin < earliestMin) {
    return {
      valid: false,
      message: `Eid prayer time (${time}) must be at or after ${minutesToHHmm(earliestMin)} (sunrise ${calcDay.sunrise} + ${sunriseWindowMinutes}m)${dateSuffix}`,
    };
  }

  if (timeMin >= dhuhrMin) {
    return {
      valid: false,
      message: `Eid prayer time (${time}) must be earlier than Dhuhr/zawal (${calcDay.dhuhr})${dateSuffix}`,
    };
  }

  return { valid: true };
};
