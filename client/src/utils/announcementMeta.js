import { ANNOUNCEMENT_CATEGORIES } from '../config/permissions.js';

export const ANNOUNCEMENT_META = Object.freeze({
  [ANNOUNCEMENT_CATEGORIES.NOTICE]: Object.freeze({
    label: 'Notice',
    badgeVariant: 'warning',
  }),
  [ANNOUNCEMENT_CATEGORIES.UPDATE]: Object.freeze({
    label: 'Update',
    badgeVariant: 'info',
  }),
  [ANNOUNCEMENT_CATEGORIES.PROGRAM]: Object.freeze({
    label: 'Program',
    badgeVariant: 'primary',
  }),
});

export const getAnnouncementMeta = (category) =>
  ANNOUNCEMENT_META[category] || { label: category || 'Notice', badgeVariant: 'neutral' };

const getDateKeyInTimeZone = (date, timeZone = 'Asia/Kolkata') => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
};

/**
 * Returns true if the event date is today or in the future in the configured timezone,
 * matching the server's `upcoming=true` filter.
 */
export const isUpcoming = (
  eventDate,
  referenceDate = new Date(),
  timeZone = 'Asia/Kolkata'
) => {
  if (!eventDate) return false;
  const date = new Date(eventDate);
  if (Number.isNaN(date.getTime())) return false;

  return getDateKeyInTimeZone(date, timeZone) >= getDateKeyInTimeZone(referenceDate, timeZone);
};
