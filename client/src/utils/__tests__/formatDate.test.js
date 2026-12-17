import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatRelative } from '../formatDate.js';
import { isUpcoming } from '../announcementMeta.js';

describe('formatDate helpers', () => {
  it('formats valid ISO dates and returns empty string for invalid/missing inputs', () => {
    expect(formatDate('2026-12-17T10:00:00.000Z', 'Asia/Kolkata')).toBe('17 Dec 2026');
    expect(formatDate('')).toBe('');
    expect(formatDate('not-a-date')).toBe('');

    const dt = formatDateTime('2026-12-17T14:00:00.000Z', 'Asia/Kolkata');
    expect(dt).toContain('17 Dec 2026');
    expect(dt.toLowerCase()).toContain('7:30 pm');
  });

  it('formats relative times accurately against a fixed reference date', () => {
    const ref = new Date('2026-12-17T12:00:00.000Z');
    expect(formatRelative('2026-12-17T11:59:30.000Z', ref)).toBe('just now');
    expect(formatRelative('2026-12-17T11:55:00.000Z', ref)).toBe('5 minutes ago');
    expect(formatRelative('2026-12-15T12:00:00.000Z', ref)).toBe('2 days ago');
  });
});

describe('isUpcoming', () => {
  it('returns true for today or future event dates and false for past or invalid dates', () => {
    const ref = new Date('2026-12-17T12:00:00.000Z');
    expect(isUpcoming('2026-12-18T10:00:00.000Z', ref, 'Asia/Kolkata')).toBe(true);
    expect(isUpcoming('2026-12-17T01:00:00.000Z', ref, 'Asia/Kolkata')).toBe(true);
    expect(isUpcoming('2026-12-16T18:00:00.000Z', ref, 'Asia/Kolkata')).toBe(false);
    expect(isUpcoming(null, ref)).toBe(false);
    expect(isUpcoming('invalid', ref)).toBe(false);
  });
});
