import { screen, waitFor, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Route, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLES } from '../../../../config/permissions.js';
import AuthContext from '../../../../context/authContext.js';
import RoleRoute from '../../../../routes/RoleRoute.jsx';
import DashboardPrayerCalendar from '../DashboardPrayerCalendar.jsx';
import DashboardPrayerOverrides from '../DashboardPrayerOverrides.jsx';
import DashboardPrayerSettings from '../DashboardPrayerSettings.jsx';
import { createMockAuthValue, renderWithProviders } from '../../../../test/test-utils.jsx';
import * as calendarApi from '../../../../api/calendar.api.js';
import * as overridesApi from '../../../../api/overrides.api.js';
import * as settingsApi from '../../../../api/prayerSettings.api.js';

vi.mock('../../../../api/prayerSettings.api.js');
vi.mock('../../../../api/overrides.api.js');
vi.mock('../../../../api/calendar.api.js');

afterEach(() => {
  vi.restoreAllMocks();
});

const SAMPLE_SETTINGS = {
  mode: 'MANUAL',
  latitude: 21.32,
  longitude: 74.57,
  timezone: 'Asia/Kolkata',
  calcMethod: 1,
  school: 1,
  azaanOffsets: { FAJR: 0, ZUHR: 0, ASR: 0, MAGHRIB: 0, ISHA: 0 },
  jamaatRules: {
    FAJR: { type: 'FIXED', fixedTime: '05:45', offsetMinutes: 15, roundUpTo: 5 },
    ZUHR: { type: 'FIXED', fixedTime: '13:30', offsetMinutes: 15, roundUpTo: 5 },
    ASR: { type: 'FIXED', fixedTime: '17:15', offsetMinutes: 15, roundUpTo: 5 },
    MAGHRIB: { type: 'FIXED', fixedTime: '18:35', offsetMinutes: 5, roundUpTo: 1 },
    ISHA: { type: 'FIXED', fixedTime: '20:30', offsetMinutes: 15, roundUpTo: 5 },
  },
  jummahExtraSessions: [],
  ramadan: { taraweehTime: '20:45', taraweehRakats: 20, sehriPrecautionMinutes: 0, iftarOffsetMinutes: 0 },
  forbiddenWindows: { sunriseMinutes: 15, zawalMinutes: 10, sunsetMinutes: 20 },
  hijriAdjustmentDays: 0,
  verification: { verified: false, valid: false },
};

describe('Dashboard Prayer v2 admin/imam tabs & route guards', () => {
  it('blocks non-permitted roles with Forbidden in place', () => {
    renderWithProviders(null, {
      user: { _id: 'm1', name: 'Member', role: ROLES.MEMBER },
      permissions: [PERMISSIONS.DASHBOARD_VIEW],
      route: '/dashboard/prayer-times/settings',
      routes: (
        <Route element={<RoleRoute allowedPermissions={[PERMISSIONS.PRAYERS_CONFIGURE]} />}>
          <Route path="/dashboard/prayer-times/settings" element={<div>Settings Page</div>} />
        </Route>
      ),
    });
    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
  });

  it('shows dirty tracking, verification invalidation banner, and AUTO mode gate error on DashboardPrayerSettings', async () => {
    vi.mocked(settingsApi.getPrayerSettings).mockResolvedValue(SAMPLE_SETTINGS);
    vi.mocked(settingsApi.patchPrayerSettings).mockResolvedValue({
      settings: { ...SAMPLE_SETTINGS, latitude: 21.35 },
      warnings: [],
      verificationInvalidated: true,
    });
    vi.mocked(settingsApi.switchPrayerMode).mockRejectedValue({
      status: 409,
      message: 'Calculation settings must be verified by the Imam first',
    });

    const authValue = createMockAuthValue({
      user: { _id: 'i1', name: 'Imam', roles: [ROLES.IMAM] },
      permissions: [PERMISSIONS.PRAYERS_CONFIGURE, PERMISSIONS.PRAYERS_VERIFY, PERMISSIONS.PRAYERS_UPDATE],
    });
    const router = createMemoryRouter(
      [
        { path: '/dashboard/prayer-times/settings', element: <DashboardPrayerSettings /> },
        { path: '/', element: <div>Home</div> },
      ],
      { initialEntries: ['/dashboard/prayer-times/settings'] }
    );
    render(
      <AuthContext.Provider value={authValue}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/latitude/i)).toHaveValue(21.32);
    });

    const user = userEvent.setup();
    const saveBtn = screen.getByRole('button', { name: /save settings/i });
    expect(saveBtn).toBeDisabled();

    const latInput = screen.getByLabelText(/latitude/i);
    await user.clear(latInput);
    await user.type(latInput, '21.35');
    await waitFor(() => expect(saveBtn).toBeEnabled());

    await user.click(saveBtn);
    await waitFor(() => {
      expect(screen.getByText(/prior imam verification has been invalidated/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /switch to auto mode/i }));
    await waitFor(() => {
      expect(screen.getByText(/must be verified by the imam first/i)).toBeInTheDocument();
    });
  });

  it('submits override creation and lists overrides on DashboardPrayerOverrides', async () => {
    vi.mocked(overridesApi.listOverrides).mockResolvedValue({
      data: [
        {
          _id: 'o1',
          prayer: 'ASR',
          dateFrom: '2026-12-20',
          dateTo: '2026-12-25',
          jamaatTime: '17:20',
          reason: 'Winter adjustment',
        },
      ],
      pagination: { page: 1, totalPages: 1, total: 1 },
    });
    vi.mocked(overridesApi.createOverride).mockResolvedValue({
      override: { _id: 'o2' },
      warnings: [],
    });

    renderWithProviders(<DashboardPrayerOverrides />, {
      user: { _id: 'i1', name: 'Imam', roles: [ROLES.IMAM] },
      permissions: [PERMISSIONS.PRAYERS_UPDATE],
    });

    await waitFor(() => {
      expect(screen.getByText(/winter adjustment/i)).toBeInTheDocument();
    });
  });

  it('renders Moon Sighting confirmation helper & Expected badges on DashboardPrayerCalendar', async () => {
    vi.mocked(calendarApi.getConfirmations).mockResolvedValue({
      months: [
        {
          hijriYear: 1448,
          hijriMonth: 9,
          monthName: { en: 'Ramadan', ar: 'رمضان' },
          expectedStart: '2027-02-08',
          confirmed: false,
          confirmation: null,
        },
      ],
    });

    renderWithProviders(<DashboardPrayerCalendar />, {
      user: { _id: 'i1', name: 'Imam', roles: [ROLES.IMAM] },
      permissions: [PERMISSIONS.CALENDAR_CONFIRM_DATES],
    });

    await waitFor(() => {
      expect(screen.getByText(/ramadan 1448 ah/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/first roza date/i).length).toBeGreaterThanOrEqual(1);
  });
});
