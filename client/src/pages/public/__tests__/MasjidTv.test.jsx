import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MasjidTv from '../MasjidTv.jsx';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import * as displayApi from '../../../api/display.api.js';

vi.mock('../../../api/display.api.js');

const TV_PAYLOAD = {
  serverTime: '2026-12-18T18:29:55.000Z', // 23:59:55 IST (5 seconds before midnight)
  timeZone: 'Asia/Kolkata',
  masjid: { name: 'MASJID AL-NOOR', arabicName: 'مسجد النور', tagline: 'House of Light' },
  today: {
    date: '2026-12-18',
    isFriday: true,
    mode: 'AUTO',
    sunrise: '07:02',
    sunset: '17:53',
    prayers: [
      { name: 'FAJR', azaanTime: '05:50', jamaatTime: '06:15' },
      { name: 'JUMMAH', azaanTime: '13:00', khutbahTime: '13:15', jamaatTime: '13:30' },
      { name: 'ASR', azaanTime: '16:30', jamaatTime: '17:00' },
      { name: 'MAGHRIB', azaanTime: '17:55', jamaatTime: '18:00' },
      { name: 'ISHA', azaanTime: '19:30', jamaatTime: '20:00' },
    ],
    jummahSessions: [{ label: "Jumu'ah", azaanTime: '13:00', khutbahTime: '13:15', jamaatTime: '13:30' }],
  },
  nextPrayer: { name: 'FAJR', azaanTime: '05:50', jamaatTime: '06:15', isTomorrow: true, secondsUntil: 3 },
  hijri: { day: 10, month: 7, year: 1448, monthName: { en: 'Rajab', ar: 'رجب' }, confirmed: false },
  notices: [{ prayer: 'ASR', kind: 'jamaat_changed' }],
  announcements: [{ _id: 'a1', title: 'Community Program', excerpt: 'Join us after Maghrib.', category: 'PROGRAM' }],
  ramadan: null,
  eid: null,
  calculationInfo: { verified: true },
};

describe('MasjidTv kiosk display (/tv)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: vi.fn().mockResolvedValue({ release: vi.fn().mockResolvedValue(undefined) }) },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders all signage blocks with overflow-hidden, uses server clock, and refetches at countdown zero & midnight', async () => {
    vi.mocked(displayApi.getTvDisplay).mockResolvedValue({
      notModified: false,
      etag: '"v1"',
      data: TV_PAYLOAD,
    });

    const { container } = renderWithProviders(<MasjidTv />, { route: '/tv' });
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('MASJID AL-NOOR')).toBeInTheDocument();
    expect(screen.getByText(/please switch off your mobile phones/i)).toBeInTheDocument();
    expect(screen.getByText(/jamaat time changed/i)).toBeInTheDocument();
    expect(container.querySelector('.overflow-hidden')).not.toBeNull();

    const initialCalls = vi.mocked(displayApi.getTvDisplay).mock.calls.length;

    // Advance 6 seconds: triggers countdown=0 refetch AND midnight rollover refetch
    await act(async () => {
      vi.advanceTimersByTime(6000);
      await Promise.resolve();
    });

    expect(vi.mocked(displayApi.getTvDisplay).mock.calls.length).toBeGreaterThan(initialCalls);
  });

  it('keeps last good data visible with Offline indicator when polling fails', async () => {
    vi.mocked(displayApi.getTvDisplay)
      .mockResolvedValueOnce({ notModified: false, etag: '"v1"', data: TV_PAYLOAD })
      .mockRejectedValue(new Error('Network down'));

    renderWithProviders(<MasjidTv />, { route: '/tv' });
    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(72_000);
    });

    expect(screen.getByText('MASJID AL-NOOR')).toBeInTheDocument();
    expect(screen.getByText(/offline since/i)).toBeInTheDocument();
  });
});
