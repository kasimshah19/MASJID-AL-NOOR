/**
 * Convert 24-hour "HH:mm" string to 12-hour "h:mm AM/PM" format.
 */
export const formatTime12h = (time24) => {
  if (!time24 || typeof time24 !== 'string' || !time24.includes(':')) {
    return time24 || '--:--';
  }

  const [hoursStr, minutesStr] = time24.split(':');
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);

  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return time24;
  }

  const period = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;

  return `${hour12}:${String(minutes).padStart(2, '0')} ${period}`;
};

/**
 * Format an ISO date string into a readable date.
 */
export const formatDate = (dateValue) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
};

/**
 * Format an ISO timestamp in a specific IANA timezone (e.g., "Thursday, Dec 17, 2026").
 */
export const formatDateInTimeZone = (dateValue, timeZone = 'Asia/Kolkata') => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
};

/**
 * Format an ISO timestamp as a human-friendly relative time string.
 */
export const formatRelativeTime = (dateValue, referenceDate = new Date()) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';

  const diffSeconds = Math.max(
    0,
    Math.floor((referenceDate.getTime() - date.getTime()) / 1000)
  );

  if (diffSeconds < 60) return 'just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} minute${diffMinutes === 1 ? '' : 's'} ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
};

/**
 * Format countdown parts into "HH:MM:SS".
 */
export const formatCountdown = ({ hours = 0, minutes = 0, seconds = 0 }) => {
  return [hours, minutes, seconds]
    .map((v) => String(Math.max(0, v)).padStart(2, '0'))
    .join(':');
};
