/**
 * True only for official Google Maps iframe embed URLs (`https://www.google.com/maps/embed?...`).
 */
export const isEmbedUrl = (url) => {
  if (!url || typeof url !== 'string') return false;

  let parsed;
  try {
    parsed = new URL(url.trim());
  } catch {
    return false;
  }

  return (
    parsed.protocol === 'https:' &&
    parsed.hostname.toLowerCase() === 'www.google.com' &&
    parsed.pathname.startsWith('/maps/embed')
  );
};

/**
 * Build a safe wa.me link from a digits-only (+ optional) WhatsApp number.
 */
export const buildWhatsAppUrl = (whatsappNumber) => {
  if (!whatsappNumber || typeof whatsappNumber !== 'string') return '';
  const normalized = whatsappNumber.replace(/[^\d]/g, '');
  return normalized.length >= 8 ? `https://wa.me/${normalized}` : '';
};

/**
 * Build a clean schema.org Mosque JSON-LD payload containing only non-empty fields.
 */
export const buildMosqueJsonLd = (settings, url) => {
  if (!settings?.name) return null;

  const payload = {
    '@context': 'https://schema.org',
    '@type': 'Mosque',
    name: settings.name,
  };

  if (settings.address) payload.address = settings.address;
  if (settings.phone) payload.telephone = settings.phone;
  if (url) payload.url = url;
  if (settings.heroImageUrl) payload.image = settings.heroImageUrl;

  return payload;
};
