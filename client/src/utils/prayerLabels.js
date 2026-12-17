import { PRAYERS } from '../config/permissions.js';

export const PRAYER_LABELS = Object.freeze({
  [PRAYERS.FAJR]: Object.freeze({ label: 'Fajr', arabic: 'الفجر' }),
  [PRAYERS.ZUHR]: Object.freeze({ label: 'Zuhr', arabic: 'الظهر' }),
  [PRAYERS.ASR]: Object.freeze({ label: 'Asr', arabic: 'العصر' }),
  [PRAYERS.MAGHRIB]: Object.freeze({ label: 'Maghrib', arabic: 'المغرب' }),
  [PRAYERS.ISHA]: Object.freeze({ label: 'Isha', arabic: 'العشاء' }),
  [PRAYERS.JUMMAH]: Object.freeze({ label: "Jumu'ah", arabic: 'الجمعة' }),
});

/**
 * Return localized English and Arabic labels for a prayer constant.
 */
export const getPrayerLabel = (name) => {
  return PRAYER_LABELS[name] || { label: name || '', arabic: '' };
};
