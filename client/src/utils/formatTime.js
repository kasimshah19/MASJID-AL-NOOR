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

  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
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
