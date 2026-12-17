const DEFAULT_DESCRIPTION =
  'MASJID AL-NOOR (مسجد النور) — Daily prayer timings, community announcements, and visitor information.';

/**
 * Neutral default pillars shown on the About page; do not invent masjid-specific history or quotes.
 */
export const ABOUT_PILLARS = Object.freeze([
  Object.freeze({
    key: 'worship',
    title: 'Daily Prayer & Jumuah',
    description:
      'Consistent five daily congregational prayers and weekly Friday Khutbah with verified local timings.',
    iconName: 'clock',
  }),
  Object.freeze({
    key: 'community',
    title: 'Community Connection',
    description:
      'Regular notices, gatherings, and seasonal updates shared transparently with families and neighbors.',
    iconName: 'users',
  }),
  Object.freeze({
    key: 'learning',
    title: 'Peaceful Reflection',
    description:
      'A calm, welcoming sanctuary dedicated to worship, sincere learning, and spiritual growth.',
    iconName: 'book',
  }),
  Object.freeze({
    key: 'hospitality',
    title: 'Open & Welcoming',
    description:
      'Clear visitor guidance, accessible facilities, and open doors for everyone seeking a place of peace.',
    iconName: 'heart',
  }),
]);

export { DEFAULT_DESCRIPTION };
