const ALLOWED_GOOGLE_MAPS_HOSTS = new Set([
  'www.google.com',
  'google.com',
  'maps.google.com',
  'maps.app.goo.gl',
  'goo.gl',
]);

/**
 * Validate that a Google Maps URL uses HTTPS and belongs to an official Google Maps host.
 */
export const isAllowedGoogleMapsUrl = (value) => {
  if (!value || typeof value !== 'string') return false;

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_GOOGLE_MAPS_HOSTS.has(hostname)) return false;

  if (hostname === 'google.com' || hostname === 'www.google.com') {
    return parsed.pathname.startsWith('/maps');
  }

  return true;
};

/**
 * True only for official Google Maps iframe embed URLs (`https://www.google.com/maps/embed?...`).
 */
export const isEmbedUrl = (value) => {
  if (!value || typeof value !== 'string') return false;

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }

  return (
    parsed.protocol === 'https:' &&
    parsed.hostname.toLowerCase() === 'www.google.com' &&
    parsed.pathname.startsWith('/maps/embed')
  );
};
