import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import * as settingsApi from '../../../api/settings.api.js';
import * as prayerApi from '../../../api/prayerTimes.api.js';
import * as announcementsApi from '../../../api/announcements.api.js';
import Home from '../Home.jsx';

vi.mock('../../../api/settings.api.js', () => ({
  getSettings: vi.fn(),
}));

vi.mock('../../../api/prayerTimes.api.js', () => ({
  getPrayerTimes: vi.fn(),
}));

vi.mock('../../../api/announcements.api.js', () => ({
  list: vi.fn(),
}));

describe('Home page graceful rendering and fallbacks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders default hero image when heroImageUrl is empty and hides missing optional fields cleanly', async () => {
    settingsApi.getSettings.mockResolvedValueOnce({
      name: 'MASJID AL-NOOR',
      arabicName: 'مسجد النور',
      tagline: '',
      welcomeMessage: '',
      heroImageUrl: '',
      photoUrl: '',
    });
    prayerApi.getPrayerTimes.mockResolvedValueOnce({
      prayers: [
        { name: 'FAJR', azaanTime: '05:15', jamaatTime: '05:45', order: 1 },
        { name: 'ZUHR', azaanTime: '13:00', jamaatTime: '13:30', order: 2 },
      ],
      nextPrayer: {
        name: 'FAJR',
        azaanTime: '05:15',
        jamaatTime: '05:45',
        isTomorrow: false,
        secondsUntil: 600,
      },
      isFriday: false,
    });
    announcementsApi.list.mockResolvedValue({
      data: [],
      pagination: { page: 1, totalPages: 1, total: 0 },
    });

    renderWithProviders(<Home />);

    const heroImg = await screen.findByAltText(/MASJID AL-NOOR exterior sanctuary/i);
    expect(heroImg).toHaveAttribute('src', '/images/hero-default.svg');
    expect(heroImg).toHaveAttribute('fetchpriority', 'high');
    expect(screen.getByText("Today's Timings")).toBeInTheDocument();
  });

  it('degrades quietly without crashing when prayer times and announcements calls fail', async () => {
    settingsApi.getSettings.mockResolvedValueOnce({
      name: 'MASJID AL-NOOR',
      arabicName: 'مسجد النور',
    });
    prayerApi.getPrayerTimes.mockRejectedValueOnce({ message: 'Prayer API down' });
    announcementsApi.list.mockRejectedValue({ message: 'Announcements API down' });

    renderWithProviders(<Home />);

    expect(
      await screen.findByText(/Live prayer countdown temporarily unavailable/i)
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/Latest announcements are temporarily unavailable/i)
    ).toBeInTheDocument();
  });
});
