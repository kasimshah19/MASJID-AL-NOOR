import { describe, expect, it } from 'vitest';
import { formatCountdown, formatTime12h } from '../formatTime.js';

describe('formatTime12h', () => {
  it('formats midnight, noon, afternoon, and invalid strings cleanly', () => {
    expect(formatTime12h('00:00')).toBe('12:00 AM');
    expect(formatTime12h('12:00')).toBe('12:00 PM');
    expect(formatTime12h('12:30')).toBe('12:30 PM');
    expect(formatTime12h('13:05')).toBe('1:05 PM');
    expect(formatTime12h('23:59')).toBe('11:59 PM');
    expect(formatTime12h('24:00')).toBe('24:00');
    expect(formatTime12h('')).toBe('--:--');
  });
});

describe('formatCountdown', () => {
  it('formats hours, minutes, and seconds with zero padding', () => {
    expect(formatCountdown({ hours: 1, minutes: 5, seconds: 9 })).toBe('01:05:09');
    expect(formatCountdown({ hours: 0, minutes: 12, seconds: 3 })).toBe('00:12:03');
  });
});
