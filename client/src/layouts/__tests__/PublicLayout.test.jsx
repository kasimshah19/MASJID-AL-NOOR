import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/test-utils.jsx';
import * as settingsApi from '../../api/settings.api.js';
import * as prayerApi from '../../api/prayerTimes.api.js';
import PublicLayout from '../PublicLayout.jsx';

vi.mock('../../api/settings.api.js', () => ({
  getSettings: vi.fn(),
}));

vi.mock('../../api/prayerTimes.api.js', () => ({
  getPrayerTimes: vi.fn(),
}));

describe('PublicLayout navbar scroll & mobile drawer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'scrollY', { value: 0, writable: true });
    settingsApi.getSettings.mockResolvedValue({
      name: 'MASJID AL-NOOR',
      arabicName: 'مسجد النور',
    });
    prayerApi.getPrayerTimes.mockResolvedValue({ prayers: [], isFriday: false });
  });

  it('switches header from transparent to solid after scrolling > 24px on Home', async () => {
    renderWithProviders(null, {
      route: '/',
      routes: (
        <Route element={<PublicLayout />}>
          <Route path="/" element={<div>Hero Content</div>} />
        </Route>
      ),
    });

    const header = screen.getByRole('banner');
    expect(header).toHaveAttribute('data-solid', 'false');

    Object.defineProperty(window, 'scrollY', { value: 80, writable: true });
    fireEvent.scroll(window);

    await waitFor(() => {
      expect(header).toHaveAttribute('data-solid', 'true');
    });
  });

  it('opens mobile navigation drawer and closes it on Escape', async () => {
    renderWithProviders(null, {
      route: '/',
      routes: (
        <Route element={<PublicLayout />}>
          <Route path="/" element={<div>Hero Content</div>} />
        </Route>
      ),
    });

    const toggle = screen.getByRole('button', { name: /open navigation menu/i });
    fireEvent.click(toggle);

    expect(
      await screen.findByRole('dialog', { name: /mobile navigation/i })
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /mobile navigation/i })
      ).not.toBeInTheDocument();
    });
  });
});
