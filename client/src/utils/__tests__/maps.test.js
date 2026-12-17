import { describe, expect, it } from 'vitest';
import {
  buildMosqueJsonLd,
  buildWhatsAppUrl,
  isEmbedUrl,
} from '../maps.js';

describe('maps utilities', () => {
  it('allows only https://www.google.com/maps/embed URLs in isEmbedUrl', () => {
    expect(
      isEmbedUrl('https://www.google.com/maps/embed?pb=!1m18!1m12!1m3')
    ).toBe(true);
    expect(isEmbedUrl('https://maps.google.com/?q=Masjid')).toBe(false);
    expect(isEmbedUrl('http://www.google.com/maps/embed?pb=123')).toBe(false);
    expect(isEmbedUrl('javascript:alert(1)')).toBe(false);
    expect(isEmbedUrl('')).toBe(false);
  });

  it('builds safe WhatsApp links cleanly', () => {
    expect(buildWhatsAppUrl('+91 98765-43210')).toBe('https://wa.me/919876543210');
    expect(buildWhatsAppUrl('123')).toBe('');
  });
});

describe('buildMosqueJsonLd', () => {
  it('produces valid JSON-LD and omits undefined or empty optional fields', () => {
    const jsonLd = buildMosqueJsonLd(
      {
        name: 'MASJID AL-NOOR',
        address: '123 Noor Road',
        phone: '',
        heroImageUrl: '',
      },
      'https://masjidalnoor.example'
    );

    expect(jsonLd).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Mosque',
      name: 'MASJID AL-NOOR',
      address: '123 Noor Road',
      url: 'https://masjidalnoor.example',
    });
    expect('telephone' in jsonLd).toBe(false);
    expect('image' in jsonLd).toBe(false);
    expect(() => JSON.parse(JSON.stringify(jsonLd))).not.toThrow();
  });
});
