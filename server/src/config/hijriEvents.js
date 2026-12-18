/**
 * Data-driven Hijri calendar occasions & sunnah-fast markers.
 * Neutral labels only; disputed dates remain disabled unless explicitly enabled after Imam review.
 */

export const HIJRI_EVENT_KINDS = Object.freeze({
  OCCASION: 'occasion',
  SUNNAH_FAST: 'sunnah_fast',
  EID: 'eid',
});

export const HIJRI_EVENTS = Object.freeze([
  Object.freeze({
    key: 'islamic_new_year',
    month: 1,
    days: Object.freeze([1]),
    label: 'Islamic New Year (1 Muharram)',
    kind: HIJRI_EVENT_KINDS.OCCASION,
    enabled: true,
    needsImamReview: false,
  }),
  Object.freeze({
    key: 'ashura',
    month: 1,
    days: Object.freeze([10]),
    label: 'Day of Ashura (10 Muharram)',
    kind: HIJRI_EVENT_KINDS.OCCASION,
    enabled: true,
    needsImamReview: false,
  }),
  Object.freeze({
    key: 'ramadan_start',
    month: 9,
    days: Object.freeze([1]),
    label: 'First Day of Ramadan',
    kind: HIJRI_EVENT_KINDS.OCCASION,
    enabled: true,
    needsImamReview: false,
  }),
  Object.freeze({
    key: 'ramadan_odd_nights',
    month: 9,
    days: Object.freeze([21, 23, 25, 27, 29]),
    label: 'Last 10 Nights (Odd Night Possible)',
    kind: HIJRI_EVENT_KINDS.OCCASION,
    enabled: true,
    needsImamReview: false,
  }),
  Object.freeze({
    key: 'eid_fitr',
    month: 10,
    days: Object.freeze([1]),
    label: 'Eid ul-Fitr (1 Shawwal)',
    kind: HIJRI_EVENT_KINDS.EID,
    enabled: true,
    needsImamReview: false,
  }),
  Object.freeze({
    key: 'day_of_arafah',
    month: 12,
    days: Object.freeze([9]),
    label: 'Day of Arafah (9 Dhul Hijjah)',
    kind: HIJRI_EVENT_KINDS.OCCASION,
    enabled: true,
    needsImamReview: false,
  }),
  Object.freeze({
    key: 'eid_adha',
    month: 12,
    days: Object.freeze([10]),
    label: 'Eid ul-Adha (10 Dhul Hijjah)',
    kind: HIJRI_EVENT_KINDS.EID,
    enabled: true,
    needsImamReview: false,
  }),
  Object.freeze({
    key: 'days_of_tashreeq',
    month: 12,
    days: Object.freeze([11, 12, 13]),
    label: 'Days of Tashreeq (11–13 Dhul Hijjah)',
    kind: HIJRI_EVENT_KINDS.OCCASION,
    enabled: true,
    needsImamReview: false,
  }),
  Object.freeze({
    key: 'white_days',
    month: null, // Applies every Hijri month
    days: Object.freeze([13, 14, 15]),
    label: 'Ayyam al-Beed (White Days)',
    kind: HIJRI_EVENT_KINDS.SUNNAH_FAST,
    enabled: true,
    needsImamReview: false,
  }),
  Object.freeze({
    key: 'monday_thursday_fast',
    month: null,
    weekdays: Object.freeze([1, 4]), // Monday = 1, Thursday = 4
    label: 'Monday / Thursday Fast Day',
    kind: HIJRI_EVENT_KINDS.SUNNAH_FAST,
    enabled: true,
    needsImamReview: false,
  }),
  // Disabled by default (disputed observances; Imam may review before enabling)
  Object.freeze({
    key: 'mid_shaban',
    month: 8,
    days: Object.freeze([15]),
    label: "15 Sha'ban",
    kind: HIJRI_EVENT_KINDS.OCCASION,
    enabled: false,
    needsImamReview: true,
  }),
  Object.freeze({
    key: 'rabi_awwal_12',
    month: 3,
    days: Object.freeze([12]),
    label: "12 Rabi' al-Awwal",
    kind: HIJRI_EVENT_KINDS.OCCASION,
    enabled: false,
    needsImamReview: true,
  }),
  Object.freeze({
    key: 'rajab_27',
    month: 7,
    days: Object.freeze([27]),
    label: '27 Rajab',
    kind: HIJRI_EVENT_KINDS.OCCASION,
    enabled: false,
    needsImamReview: true,
  }),
]);

/**
 * Filter matching enabled events for a given resolved Hijri day + Gregorian weekday (0=Sun..6=Sat).
 */
export const getEventsForHijriDay = ({
  month,
  day,
  weekdayIndex = null,
  includeDisabled = false,
} = {}) => {
  const results = [];

  for (const ev of HIJRI_EVENTS) {
    if (!includeDisabled && !ev.enabled) continue;

    if (Array.isArray(ev.weekdays)) {
      if (weekdayIndex !== null && ev.weekdays.includes(weekdayIndex)) {
        results.push({
          key: ev.key,
          label: ev.label,
          kind: ev.kind,
        });
      }
      continue;
    }

    const monthMatches = ev.month === null || ev.month === month;
    const dayMatches = Array.isArray(ev.days) && ev.days.includes(day);
    if (monthMatches && dayMatches) {
      results.push({
        key: ev.key,
        label: ev.label,
        kind: ev.kind,
      });
    }
  }

  return results;
};
