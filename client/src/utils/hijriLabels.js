export const HIJRI_MONTHS = Object.freeze([
  { month: 1, en: 'Muharram', ar: 'محرم' },
  { month: 2, en: 'Safar', ar: 'صفر' },
  { month: 3, en: "Rabi' al-Awwal", ar: 'ربيع الأول' },
  { month: 4, en: "Rabi' al-Thani", ar: 'ربيع الثاني' },
  { month: 5, en: 'Jumada al-Awwal', ar: 'جمادى الأولى' },
  { month: 6, en: 'Jumada al-Thani', ar: 'جمادى الثانية' },
  { month: 7, en: 'Rajab', ar: 'رجب' },
  { month: 8, en: "Sha'ban", ar: 'شعبان' },
  { month: 9, en: 'Ramadan', ar: 'رمضان' },
  { month: 10, en: 'Shawwal', ar: 'شوال' },
  { month: 11, en: "Dhul Qi'dah", ar: 'ذو القعدة' },
  { month: 12, en: 'Dhul Hijjah', ar: 'ذو الحجة' },
]);

export const CALENDAR_WEEK_STARTS = Object.freeze([
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
]);

export const formatHijriDate = (hijri) => {
  if (!hijri || !hijri.day || !hijri.month || !hijri.year) return '';
  const fallbackName = HIJRI_MONTHS.find((m) => m.month === Number(hijri.month))?.en;
  const monthEn = hijri.monthName?.en || fallbackName || `Month ${hijri.month}`;
  return `${hijri.day} ${monthEn} ${hijri.year} AH`;
};
