import { describe, expect, it } from 'vitest';
import { getSafeRedirect } from '../safeRedirect.js';

describe('getSafeRedirect', () => {
  it('accepts valid internal paths starting with a single slash', () => {
    expect(getSafeRedirect('/dashboard/admin', '/fallback')).toBe('/dashboard/admin');
    expect(getSafeRedirect('/announcements?page=2#top', '/fallback')).toBe(
      '/announcements?page=2#top'
    );
  });

  it('rejects protocol-relative, external, javascript, and backslash URLs', () => {
    expect(getSafeRedirect('//evil.com', '/fallback')).toBe('/fallback');
    expect(getSafeRedirect('https://evil.com', '/fallback')).toBe('/fallback');
    expect(getSafeRedirect('http://evil.com', '/fallback')).toBe('/fallback');
    expect(getSafeRedirect('javascript:alert(1)', '/fallback')).toBe('/fallback');
    expect(getSafeRedirect('/\\evil.com', '/fallback')).toBe('/fallback');
    expect(getSafeRedirect(null, '/fallback')).toBe('/fallback');
  });
});
