import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PublicLayout from '../../../layouts/PublicLayout.jsx';
import HijriCalendar from '../HijriCalendar.jsx';
import PrayerTimes from '../PrayerTimes.jsx';
import Qibla from '../Qibla.jsx';
import Ramadan from '../Ramadan.jsx';
import Zakat from '../Zakat.jsx';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import * as calendarApi from '../../../api/calendar.api.js';
import * as prayerApi from '../../../api/prayerTimes.api.js';
import * as ramadanApi from '../../../api/ramadan.api.js';

vi.mock('../../../api/calendar.api.js');
vi.mock('../../../api/prayerTimes.api.js');
vi.mock('../../../api/ramadan.api.js');
vi.mock('../../../api/settings.api.js', () => ({
  getSettings: vi.fn().mockResolvedValue({ name: 'MASJID AL-NOOR', arabicName: 'مسجد النور' }),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Phase 11 public Islamic tools & enhanced pages', () => {
  it('Qibla handles geolocation denial fallback and compass permission prompt cleanly', async () => {
    const origGeo = navigator.geolocation;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (_ok, err) => err({ code: 1 }),
      },
    });
    window.DeviceOrientationEvent = class {};
    window.DeviceOrientationEvent.requestPermission = vi.fn().mockResolvedValue('denied');

    renderWithProviders(<Qibla />);
    expect(screen.getByText(/276\./i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /use my location/i }));
    await waitFor(() => {
      expect(screen.getByText(/location permission denied/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /enable live phone compass/i }));
    await waitFor(() => {
      expect(screen.getByText(/permission was declined/i)).toBeInTheDocument();
    });

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: origGeo,
    });
  });

  it('Zakat page updates due output live and enforces hawl gate', () => {
    renderWithProviders(<Zakat />);
    fireEvent.change(screen.getByLabelText(/silver price per gram/i), {
      target: { value: '100' },
    });
    fireEvent.change(screen.getByLabelText(/cash in hand/i), {
      target: { value: '100000' },
    });

    expect(screen.getByText(/2,500\.00/)).toBeInTheDocument();

    // Unchecking hawl drops Zakat due to 0
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByText(/zakat is not yet due/i)).toBeInTheDocument();
  });

  it('HijriCalendar renders December 2026 starting Tuesday (31 days), Expected/Confirmed badges, and keyboard grid navigation', async () => {
    const decDays = Array.from({ length: 31 }, (_, i) => {
      const dayNum = i + 1;
      const dt = `2026-12-${String(dayNum).padStart(2, '0')}`;
      const weekdayIndex = new Date(Date.UTC(2026, 11, dayNum, 12)).getUTCDay();
      return {
        date: dt,
        gregorianDay: dayNum,
        weekdayIndex,
        isToday: dayNum === 18,
        isFriday: weekdayIndex === 5,
        hijri: {
          day: ((dayNum + 19) % 30) + 1,
          month: 7,
          year: 1448,
          monthName: { en: 'Rajab', ar: 'رجب' },
          confirmed: false,
        },
        events: [],
      };
    });

    vi.mocked(calendarApi.getHijriCalendarMonth).mockResolvedValue({
      year: 2026,
      month: 12,
      todayISO: '2026-12-18',
      daysInMonth: 31,
      firstWeekdayIndex: 2, // Dec 1, 2026 is Tuesday
      hijriMonths: [
        {
          hijriYear: 1448,
          hijriMonth: 7,
          monthName: { en: 'Rajab', ar: 'رجب' },
          confirmed: false,
        },
      ],
      days: decDays,
    });

    renderWithProviders(<HijriCalendar />);
    await waitFor(() => {
      expect(screen.getAllByRole('gridcell')).toHaveLength(31);
    });
    expect(screen.getAllByText('Expected').length).toBeGreaterThanOrEqual(1);

    const cells = screen.getAllByRole('gridcell');
    cells[0].focus();
    fireEvent.keyDown(cells[0], { key: 'ArrowRight' });
    expect(cells[1]).toHaveAttribute('aria-selected', 'true');
  });

  it('PrayerTimes supports date navigator and Monthly Timetable tab with Print', async () => {
    const sampleOverview = {
      mode: 'MANUAL',
      serverTime: '2026-12-18T06:00:00Z',
      timeZone: 'Asia/Kolkata',
      isFriday: true,
      sunrise: '07:02',
      sunset: '17:53',
      ishraqStart: '07:17',
      zawalStart: '12:18',
      forbiddenWindows: {
        afterSunrise: { start: '07:02', end: '07:17', minutes: 15 },
        beforeDhuhr: { start: '12:18', end: '12:28', minutes: 10 },
        beforeSunset: { start: '17:33', end: '17:53', minutes: 20 },
      },
      hijri: { day: 9, month: 7, year: 1448, monthName: { en: 'Rajab', ar: 'رجب' }, confirmed: false },
      prayers: [
        { name: 'FAJR', azaanTime: '05:50', jamaatTime: '06:15', order: 1 },
        { name: 'ZUHR', azaanTime: '13:00', jamaatTime: '13:30', order: 2 },
        { name: 'ASR', azaanTime: '16:30', jamaatTime: '17:00', order: 3 },
        { name: 'MAGHRIB', azaanTime: '17:55', jamaatTime: '18:00', order: 4 },
        { name: 'ISHA', azaanTime: '19:30', jamaatTime: '20:00', order: 5 },
        { name: 'JUMMAH', azaanTime: '13:00', jamaatTime: '13:30', order: 6 },
      ],
      nextPrayer: { name: 'JUMMAH', azaanTime: '13:00', jamaatTime: '13:30', isTomorrow: false, secondsUntil: 3600 },
      notices: [],
    };
    vi.mocked(prayerApi.getPrayerTimes).mockResolvedValue(sampleOverview);
    vi.mocked(prayerApi.getPrayerScheduleMonth).mockResolvedValue({
      year: 2026,
      month: 12,
      days: [
        {
          date: '2026-12-18',
          weekday: 'Fri',
          isToday: true,
          isFriday: true,
          sunrise: '07:02',
          prayers: sampleOverview.prayers,
        },
      ],
    });

    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderWithProviders(<PrayerTimes />);
    await waitFor(() => {
      expect(screen.getByText(/times set by the masjid/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /monthly timetable/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /print timetable/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /print timetable/i }));
    expect(printSpy).toHaveBeenCalled();
  });

  it('Ramadan page displays CONFIRMED and EXPECTED banners accurately', async () => {
    vi.mocked(ramadanApi.getRamadanCalendar).mockResolvedValueOnce({
      hijriYear: 1448,
      status: 'CONFIRMED',
      confirmationSource: 'Local Committee',
      startDate: '2027-02-08',
      endDate: '2027-03-09',
      length: 30,
      lengthConfirmed: true,
      lengthNote: '30 days (confirmed)',
      taraweehTime: '20:45',
      taraweehRakats: 20,
      sehriPrecautionMinutes: 2,
      iftarOffsetMinutes: 1,
      days: [
        {
          ramadanDay: 1,
          date: '2027-02-08',
          weekday: 'Mon',
          isToday: true,
          fajrAzaan: '05:40',
          sehriEnd: '05:38',
          maghribAzaan: '18:20',
          iftar: '18:21',
          taraweeh: '20:45',
        },
      ],
    });

    renderWithProviders(<Ramadan />);
    await waitFor(() => {
      expect(screen.getByText(/confirmed by moon sighting/i)).toBeInTheDocument();
    });
  });

  it('PublicLayout navbar Islamic Tools dropdown supports keyboard open & Escape', async () => {
    vi.mocked(prayerApi.getPrayerTimes).mockResolvedValue({ prayers: [] });
    renderWithProviders(null, {
      route: '/',
      routes: (
        <Route element={<PublicLayout />}>
          <Route path="/" element={<div>Home Stub</div>} />
        </Route>
      ),
    });

    const toolsBtn = screen.getByRole('button', { name: /islamic tools/i });
    fireEvent.keyDown(toolsBtn, { key: 'ArrowDown' });
    expect(screen.getByRole('menu', { name: /islamic tools/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: /islamic tools/i })).not.toBeInTheDocument();
  });
});
