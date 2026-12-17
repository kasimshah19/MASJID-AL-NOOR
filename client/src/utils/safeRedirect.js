/**
 * Validate a post-login redirect target to prevent open-redirect vulnerabilities.
 * Accepts only internal paths starting with a single "/" (rejects "//", protocols, backslashes).
 */
export const getSafeRedirect = (target, fallback = '/') => {
  if (typeof target !== 'string') return fallback;

  const trimmed = target.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (
    trimmed.includes('\\') ||
    [...trimmed].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127)
  ) {
    return fallback;
  }

  try {
    const resolved = new URL(trimmed, 'http://localhost');
    if (resolved.origin !== 'http://localhost') return fallback;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
};
