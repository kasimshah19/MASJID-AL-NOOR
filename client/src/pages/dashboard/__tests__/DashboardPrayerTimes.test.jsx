import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSION_VALUES, ROLES } from '../../../config/permissions.js';
import AuthContext from '../../../context/authContext.js';
import { createMockAuthValue } from '../../../test/test-utils.jsx';
import * as prayerApi from '../../../api/prayerTimes.api.js';
import DashboardPrayerTimes from '../DashboardPrayerTimes.jsx';

vi.mock('../../../api/prayerTimes.api.js', () => ({
  getPrayerTimes: vi.fn(),
  updateAllPrayers: vi.fn(),
}));

const INITIAL_DATA = {
  prayers: [
    { name: 'FAJR', azaanTime: '05:15', jamaatTime: '05:45', order: 1 },
    { name: 'ZUHR', azaanTime: '13:00', jamaatTime: '13:30', order: 2 },
    { name: 'ASR', azaanTime: '16:45', jamaatTime: '17:15', order: 3 },
    { name: 'MAGHRIB', azaanTime: '18:30', jamaatTime: '18:35', order: 4 },
    { name: 'ISHA', azaanTime: '20:00', jamaatTime: '20:30', order: 5 },
    { name: 'JUMMAH', azaanTime: '13:00', jamaatTime: '13:30', order: 6 },
  ],
  nextPrayer: { name: 'FAJR', jamaatTime: '05:45', isTomorrow: false, secondsUntil: 3600 },
  isFriday: false,
  lastUpdatedAt: '2026-12-17T10:00:00.000Z',
  lastUpdatedBy: 'Masjid Admin',
};

const renderPage = () => {
  const authValue = createMockAuthValue({
    user: { _id: '1', name: 'Masjid Imam', role: ROLES.IMAM },
    permissions: PERMISSION_VALUES,
  });

  const router = createMemoryRouter(
    [{ path: '/dashboard/prayer-times', element: <DashboardPrayerTimes /> }],
    { initialEntries: ['/dashboard/prayer-times'] }
  );

  return render(
    <AuthContext.Provider value={authValue}>
      <RouterProvider router={router} />
    </AuthContext.Provider>
  );
};

describe('DashboardPrayerTimes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prayerApi.getPrayerTimes.mockResolvedValue(INITIAL_DATA);
  });

  it('loads 6 prefilled rows, disables Save until dirty, and resets cleanly', async () => {
    renderPage();

    const fajrAzaan = await screen.findByLabelText('Fajr Azaan');
    expect(fajrAzaan).toHaveValue('05:15');
    expect(screen.getByLabelText("Jumu'ah Jamaat")).toHaveValue('13:30');

    const saveButton = screen.getByRole('button', { name: /save changes/i });
    const resetButton = screen.getByRole('button', { name: /reset/i });
    expect(saveButton).toBeDisabled();
    expect(resetButton).toBeDisabled();

    fireEvent.change(fajrAzaan, { target: { value: '05:10' } });

    await waitFor(() => {
      expect(saveButton).toBeEnabled();
      expect(screen.getByText('Edited')).toBeInTheDocument();
    });

    fireEvent.click(resetButton);

    await waitFor(() => {
      expect(screen.getByLabelText('Fajr Azaan')).toHaveValue('05:15');
      expect(saveButton).toBeDisabled();
    });
  });

  it('shows inline error and disables Save when jamaat is earlier than azaan', async () => {
    renderPage();

    const fajrJamaat = await screen.findByLabelText('Fajr Jamaat');
    fireEvent.change(fajrJamaat, { target: { value: '05:00' } });

    expect(
      await screen.findByText('Jamaat time must be at or after the azaan time')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save changes/i })).toBeDisabled();
    expect(prayerApi.updateAllPrayers).not.toHaveBeenCalled();
  });

  it('maps backend field errors like prayers.2.jamaatTime onto the form', async () => {
    prayerApi.updateAllPrayers.mockRejectedValueOnce({
      message: 'Validation failed',
      errors: [{ field: 'prayers.2.jamaatTime', message: 'Server invalid jamaat' }],
    });

    renderPage();

    const asrJamaat = await screen.findByLabelText('Asr Jamaat');
    fireEvent.change(asrJamaat, { target: { value: '17:20' } });

    const saveButton = screen.getByRole('button', { name: /save changes/i });
    await waitFor(() => expect(saveButton).toBeEnabled());
    fireEvent.click(saveButton);

    expect(await screen.findByText('Server invalid jamaat')).toBeInTheDocument();
  });

  it('submits all 6 items and shows success toast', async () => {
    prayerApi.updateAllPrayers.mockResolvedValueOnce({
      ...INITIAL_DATA,
      prayers: INITIAL_DATA.prayers.map((p) =>
        p.name === 'FAJR' ? { ...p, azaanTime: '05:10' } : p
      ),
    });

    renderPage();

    const fajrAzaan = await screen.findByLabelText('Fajr Azaan');
    fireEvent.change(fajrAzaan, { target: { value: '05:10' } });

    const saveButton = screen.getByRole('button', { name: /save changes/i });
    await waitFor(() => expect(saveButton).toBeEnabled());
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(prayerApi.updateAllPrayers).toHaveBeenCalledTimes(1);
    });

    const payload = prayerApi.updateAllPrayers.mock.calls[0][0];
    expect(payload.prayers).toHaveLength(6);
    expect(payload.prayers[0]).toEqual({
      name: 'FAJR',
      azaanTime: '05:10',
      jamaatTime: '05:45',
    });
    expect(
      await screen.findByText(/prayer timings saved successfully/i)
    ).toBeInTheDocument();
  });
});
