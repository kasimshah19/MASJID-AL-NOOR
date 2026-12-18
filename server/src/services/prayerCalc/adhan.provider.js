import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  Madhab,
  PrayerTimes,
} from 'adhan';
import {
  roundSecondsFractionDown,
  roundSecondsFractionUp,
} from '../../lib/prayerRules.js';

const buildAdhanParams = (calcMethod, school) => {
  let params;
  switch (Number(calcMethod)) {
    case 0:
      // Shia Ithna-Ashari (Leva Institute / Jafari)
      params = new CalculationParameters('Other', 16, 14);
      params.maghribAngle = 4;
      break;
    case 1:
      params = CalculationMethod.Karachi();
      break;
    case 2:
      params = CalculationMethod.NorthAmerica();
      break;
    case 3:
      params = CalculationMethod.MuslimWorldLeague();
      break;
    case 4:
      params = CalculationMethod.UmmAlQura();
      break;
    case 5:
      params = CalculationMethod.Egyptian();
      break;
    default:
      params = CalculationMethod.Karachi();
      break;
  }

  params.madhab = Number(school) === 1 ? Madhab.Hanafi : Madhab.Shafi;
  return params;
};

const getWallClockParts = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    hours: Number(map.hour),
    minutes: Number(map.minute),
    seconds: Number(map.second),
  };
};

const formatPrayerStart = (date, timeZone) => {
  const { hours, minutes, seconds } = getWallClockParts(date, timeZone);
  return roundSecondsFractionUp(hours, minutes, seconds);
};

const formatSunriseDown = (date, timeZone) => {
  const { hours, minutes } = getWallClockParts(date, timeZone);
  return roundSecondsFractionDown(hours, minutes);
};

/**
 * Pure local fallback calculator powered by `adhan`.
 * Applies Rule 6 directional rounding:
 * - Prayer start times (fajr, dhuhr, asr, maghrib, isha) round UP to the next minute.
 * - Sunrise rounds DOWN to the current minute.
 */
export const computeAdhanMonth = ({
  latitude,
  longitude,
  timezone,
  calcMethod,
  school,
  year,
  month,
}) => {
  const coordinates = new Coordinates(Number(latitude), Number(longitude));
  const params = buildAdhanParams(calcMethod, school);
  const daysInMonth = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  const days = [];

  for (let dayNum = 1; dayNum <= daysInMonth; dayNum += 1) {
    const dateISO = `${String(year)}-${String(month).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    const localRefDate = new Date(Number(year), Number(month) - 1, dayNum);
    const pt = new PrayerTimes(coordinates, localRefDate, params);

    days.push({
      date: dateISO,
      fajr: formatPrayerStart(pt.fajr, timezone),
      sunrise: formatSunriseDown(pt.sunrise, timezone),
      dhuhr: formatPrayerStart(pt.dhuhr, timezone),
      asr: formatPrayerStart(pt.asr, timezone),
      maghrib: formatPrayerStart(pt.maghrib, timezone),
      isha: formatPrayerStart(pt.isha, timezone),
    });
  }

  return {
    source: 'adhan-local',
    days,
  };
};
