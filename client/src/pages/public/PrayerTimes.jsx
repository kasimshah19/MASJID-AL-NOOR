import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Moon,
  Printer,
  Sun,
} from 'lucide-react';
import {
  getPrayerScheduleDay,
  getPrayerScheduleMonth,
  getPrayerTimes,
} from '../../api/prayerTimes.api.js';
import { PRAYERS } from '../../config/permissions.js';
import useCountdown from '../../hooks/useCountdown.js';
import useFetch from '../../hooks/useFetch.js';
import useSeo from '../../hooks/useSeo.js';
import { formatDateLong, shiftDateISO } from '../../utils/formatDateLong.js';
import {
  formatCountdown,
  formatRelativeTime,
  formatTime12h,
} from '../../utils/formatTime.js';
import { formatHijriDate } from '../../utils/hijriLabels.js';
import { getPrayerLabel } from '../../utils/prayerLabels.js';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import GlassCard from '../../components/public/GlassCard.jsx';
import PageBanner from '../../components/public/PageBanner.jsx';
import PrayerScheduleTable from '../../components/public/PrayerScheduleTable.jsx';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const INITIAL_NOW = new Date();
const FALLBACK_YM = {
  year: INITIAL_NOW.getFullYear(),
  month: INITIAL_NOW.getMonth() + 1,
};

const PrayerTimes = () => {
  useSeo({
    title: 'Prayer Times',
    description:
      'Verified daily Azaan and Jamaat prayer timings, Friday Jumuah schedule, sun windows, and monthly printable timetable at MASJID AL-NOOR.',
  });

  const [activeTab, setActiveTab] = useState('daily');
  const [selectedDate, setSelectedDate] = useState('');

  const overviewFetcher = useCallback(({ signal }) => getPrayerTimes({ signal }), []);
  const {
    data: overview,
    loading: overviewLoading,
    error: overviewError,
    refetch: refetchOverview,
  } = useFetch(overviewFetcher, []);

  const serverTime = overview?.serverTime;
  const overviewTz = overview?.timeZone || 'Asia/Kolkata';

  const todayISO = useMemo(() => {
    if (!serverTime) return '';
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: overviewTz,
    }).format(new Date(serverTime));
  }, [serverTime, overviewTz]);

  const effectiveDate = selectedDate || todayISO;
  const isViewingToday = !selectedDate || selectedDate === todayISO;

  const dayFetcher = useCallback(
    ({ signal }) => getPrayerScheduleDay({ date: effectiveDate, signal }),
    [effectiveDate]
  );
  const {
    data: dayData,
    loading: dayLoading,
    error: dayError,
    refetch: refetchDay,
  } = useFetch(dayFetcher, [effectiveDate], {
    enabled: Boolean(effectiveDate) && !isViewingToday,
  });

  // Monthly timetable state initialized cleanly from today
  const [monthCursor, setMonthCursor] = useState(null);
  const defaultYM = useMemo(() => {
    if (!todayISO) return FALLBACK_YM;
    const [y, m] = todayISO.split('-').map(Number);
    return { year: y, month: m };
  }, [todayISO]);

  const activeYM = monthCursor || defaultYM;

  const monthFetcher = useCallback(
    ({ signal }) =>
      getPrayerScheduleMonth({ year: activeYM.year, month: activeYM.month, signal }),
    [activeYM.year, activeYM.month]
  );
  const {
    data: monthData,
    loading: monthLoading,
    error: monthError,
    refetch: refetchMonth,
  } = useFetch(monthFetcher, [activeYM.year, activeYM.month], {
    enabled: activeTab === 'monthly',
  });

  const nextPrayer = overview?.nextPrayer || null;
  const countdown = useCountdown(nextPrayer?.secondsUntil, refetchOverview);
  const nextLabel = nextPrayer ? getPrayerLabel(nextPrayer.name) : null;

  const activeSchedule = isViewingToday ? overview : dayData;
  const displayPrayers = activeSchedule?.prayers || [];
  const isFriday = Boolean(activeSchedule?.isFriday);
  const hijriObj = activeSchedule?.hijri || null;
  const calcInfo = activeSchedule?.calculationInfo || overview?.calculationInfo;
  const activeMode = activeSchedule?.mode || overview?.mode || 'MANUAL';
  const showVerifiedAuto = activeMode === 'AUTO' && Boolean(calcInfo?.verified);

  const calcInfoLine = showVerifiedAuto
    ? `Calculated using ${calcInfo.methodName} method, ${calcInfo.schoolName} Asr.${
        calcInfo.verifiedAt
          ? ` Verified by ${calcInfo.verifiedByName || 'Imam'} on ${formatDateLong(
              String(calcInfo.verifiedAt).slice(0, 10),
              { includeWeekday: false }
            )}`
          : ''
      }`
    : 'Times set by the masjid';

  const updatedRelative = overview?.lastUpdatedAt
    ? formatRelativeTime(overview.lastUpdatedAt)
    : '';

  const shiftMonth = (delta) => {
    const base = new Date(Date.UTC(activeYM.year, activeYM.month - 1 + delta, 1));
    setMonthCursor({
      year: base.getUTCFullYear(),
      month: base.getUTCMonth() + 1,
    });
  };

  const minDateWindow = useMemo(() => {
    if (!todayISO) return undefined;
    const [y, m] = todayISO.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 - 24, 1));
    return dt.toISOString().slice(0, 10);
  }, [todayISO]);

  const maxDateWindow = useMemo(() => {
    if (!todayISO) return undefined;
    const [y, m] = todayISO.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m + 14, 0));
    return dt.toISOString().slice(0, 10);
  }, [todayISO]);

  return (
    <div>
      <PageBanner
        eyebrow="Congregational Salah"
        title="Prayer Times"
        arabicTitle="أوقات الصلاة"
        description={`${effectiveDate ? formatDateLong(effectiveDate) : 'Daily Azaan and Jamaat timings'}${
          updatedRelative ? ` • Last updated ${updatedRelative}` : ''
        }`}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="no-print bg-white/10 text-white border-white/30 hover:bg-white/20 hover:text-white"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print
          </Button>
        }
      />

      {/* Print-only header */}
      <div className="hidden print-only text-center mb-3 pb-2 border-b border-slate-300">
        <h2 className="text-lg font-bold">MASJID AL-NOOR • مسجد النور</h2>
        <p className="text-xs">
          {activeTab === 'monthly'
            ? `${MONTH_NAMES[activeYM.month - 1]} ${activeYM.year} Monthly Prayer Timetable`
            : `${effectiveDate ? formatDateLong(effectiveDate) : ''} Prayer Schedule`}
        </p>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {/* View Tabs */}
        <div
          role="tablist"
          aria-label="Prayer timetable views"
          className="no-print inline-flex rounded-xl border border-border bg-surface-card p-1 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'daily'}
            onClick={() => setActiveTab('daily')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'daily'
                ? 'bg-primary-700 text-white'
                : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
            }`}
          >
            Daily Schedule
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'monthly'}
            onClick={() => setActiveTab('monthly')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'monthly'
                ? 'bg-primary-700 text-white'
                : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
            }`}
          >
            Monthly Timetable
          </button>
        </div>

        {activeTab === 'daily' ? (
          overviewLoading || (!isViewingToday && dayLoading) ? (
            <div className="space-y-4">
              <Card>
                <Skeleton lines={2} />
              </Card>
              <Card>
                <Skeleton lines={6} />
              </Card>
            </div>
          ) : overviewError || (!isViewingToday && dayError) ? (
            <ErrorMessage
              error={overviewError || dayError}
              onRetry={isViewingToday ? refetchOverview : refetchDay}
            />
          ) : (
            <div className="space-y-6">
              {/* Date Navigator + Hijri Badge */}
              <Card className="no-print">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label="Previous day"
                      onClick={() =>
                        effectiveDate && setSelectedDate(shiftDateISO(effectiveDate, -1))
                      }
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Prev
                    </Button>
                    <input
                      type="date"
                      aria-label="Select schedule date"
                      value={effectiveDate}
                      min={minDateWindow}
                      max={maxDateWindow}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="rounded-lg border border-border-strong bg-surface-card px-3 py-1.5 text-sm text-ink min-h-[38px]"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label="Next day"
                      onClick={() =>
                        effectiveDate && setSelectedDate(shiftDateISO(effectiveDate, 1))
                      }
                    >
                      Next
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    {!isViewingToday && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedDate('')}
                      >
                        Today
                      </Button>
                    )}
                  </div>

                  {hijriObj && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-900">
                        <Moon className="h-4 w-4 text-primary-700" aria-hidden="true" />
                        {formatHijriDate(hijriObj)}
                      </span>
                      <Badge variant={hijriObj.confirmed ? 'success' : 'warning'}>
                        {hijriObj.confirmed ? 'Confirmed' : 'Expected'}
                      </Badge>
                    </div>
                  )}
                </div>
              </Card>

              {/* Jamaat changed notices */}
              {overview?.notices?.length > 0 && (
                <div
                  role="status"
                  className="flex flex-wrap items-center gap-2 rounded-2xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-900"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    <strong>Jamaat time changed:</strong>{' '}
                    {overview.notices.map((n) => getPrayerLabel(n.prayer).label).join(', ')}
                  </span>
                </div>
              )}

              {/* Compact Ramadan Card when active or within 10 days */}
              {overview?.ramadan?.withinWindow && (
                <Card className="border-primary-200 bg-primary-50/70">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="primary">
                          {overview.ramadan.active
                            ? `Ramadan Day ${overview.ramadan.currentDay}`
                            : `Ramadan in ${overview.ramadan.daysToStart} day(s)`}
                        </Badge>
                        <Badge
                          variant={
                            overview.ramadan.status === 'CONFIRMED' ? 'success' : 'warning'
                          }
                        >
                          {overview.ramadan.status === 'CONFIRMED'
                            ? 'Confirmed'
                            : 'Expected'}
                        </Badge>
                      </div>
                      <p className="text-sm text-ink">
                        Sehri ends: <strong>{formatTime12h(overview.ramadan.sehriEnd)}</strong>{' '}
                        • Iftar: <strong>{formatTime12h(overview.ramadan.iftar)}</strong>
                      </p>
                    </div>
                    <Button to="/ramadan" size="sm" variant="outline">
                      View Ramadan Calendar
                    </Button>
                  </div>
                </Card>
              )}

              {/* Eid special card when viewing Eid day */}
              {activeSchedule?.specialToday || activeSchedule?.special ? (
                <Card className="border-accent-300 bg-accent-50/70">
                  <div className="space-y-2">
                    <Badge variant="accent">
                      {(activeSchedule.specialToday || activeSchedule.special).type === 'EID_FITR'
                        ? 'Eid ul-Fitr Prayer Timings'
                        : 'Eid ul-Adha Prayer Timings'}
                    </Badge>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(activeSchedule.specialToday || activeSchedule.special).sessions?.map(
                        (s, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-accent-200 bg-surface-card p-3"
                          >
                            <p className="font-semibold text-ink">{s.label}</p>
                            <p className="text-lg font-bold text-primary-900 tabular-nums">
                              {formatTime12h(s.time)}
                            </p>
                            {s.venue && (
                              <p className="text-xs text-ink-muted">{s.venue}</p>
                            )}
                          </div>
                        )
                      )}
                    </div>
                  </div>
                </Card>
              ) : null}

              {isFriday && (
                <div className="rounded-2xl border border-primary-200 bg-primary-50 px-4 py-3 text-sm text-primary-900 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">Friday: Jumu&apos;ah</Badge>
                    <span>Jumu&apos;ah Jamaat replaces Zuhr today.</span>
                  </div>
                  {activeSchedule?.jummahSessions?.length > 0 && (
                    <div className="flex flex-wrap gap-3 text-xs font-medium">
                      {activeSchedule.jummahSessions.map((s, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg bg-white/80 px-2.5 py-1 border border-primary-200"
                        >
                          {s.label}: Azaan {formatTime12h(s.azaanTime)} • Khutbah{' '}
                          {formatTime12h(s.khutbahTime)} • Jamaat{' '}
                          {formatTime12h(s.jamaatTime)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {isViewingToday && nextPrayer && (
                <GlassCard className="border-primary-200 bg-primary-50/75">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-primary-800">
                          Next Upcoming Prayer
                        </p>
                        {nextPrayer.isTomorrow && <Badge variant="primary">Tomorrow</Badge>}
                      </div>
                      <p className="font-display text-2xl font-bold text-ink tabular-nums">
                        Next: {nextLabel?.label} in {formatCountdown(countdown)}
                      </p>
                      {nextLabel?.arabic && (
                        <p className="font-arabic text-xl text-primary-800" dir="rtl" lang="ar">
                          {nextLabel.arabic}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-sm tabular-nums">
                      <div>
                        <span className="text-ink-muted block text-xs uppercase tracking-wide">
                          Azaan
                        </span>
                        <span className="font-semibold text-ink">
                          {formatTime12h(nextPrayer.azaanTime)}
                        </span>
                      </div>
                      <div className="h-8 w-px bg-primary-200" aria-hidden="true" />
                      <div>
                        <span className="text-ink-muted block text-xs uppercase tracking-wide">
                          Jamaat
                        </span>
                        <span className="font-bold text-primary-900">
                          {formatTime12h(nextPrayer.jamaatTime)}
                        </span>
                      </div>
                    </div>
                  </div>
                </GlassCard>
              )}

              {displayPrayers.length === 0 ? (
                <EmptyState
                  title="No prayer times found"
                  description="Prayer timings will appear here once configured."
                />
              ) : (
                <PrayerScheduleTable
                  prayers={displayPrayers}
                  nextPrayer={isViewingToday ? nextPrayer : null}
                  isFriday={isFriday}
                />
              )}

              {/* Sun Timings & Approximate Makruh Windows */}
              {activeSchedule?.sunrise && (
                <div className="grid gap-4 md:grid-cols-2">
                  <Card>
                    <div className="flex items-center gap-2 mb-3">
                      <Sun className="h-4 w-4 text-accent-600" aria-hidden="true" />
                      <h2 className="font-display text-lg font-bold text-ink">
                        Solar &amp; Daily Markers
                      </h2>
                    </div>
                    <dl className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <dt className="text-ink-muted">Sunrise</dt>
                        <dd className="font-semibold tabular-nums">
                          {formatTime12h(activeSchedule.sunrise)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">Ishraq Starts</dt>
                        <dd className="font-semibold tabular-nums">
                          {formatTime12h(activeSchedule.ishraqStart)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">Zawal Starts</dt>
                        <dd className="font-semibold tabular-nums">
                          {formatTime12h(activeSchedule.zawalStart)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-muted">Sunset</dt>
                        <dd className="font-semibold tabular-nums">
                          {formatTime12h(activeSchedule.sunset)}
                        </dd>
                      </div>
                    </dl>
                  </Card>

                  {activeSchedule.forbiddenWindows && (
                    <Card>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <h2 className="font-display text-lg font-bold text-ink">
                          Makruh (Forbidden) Windows
                        </h2>
                        <Badge variant="neutral">Approximate</Badge>
                      </div>
                      <ul className="space-y-1.5 text-sm text-ink">
                        <li className="flex justify-between">
                          <span className="text-ink-muted">After Sunrise</span>
                          <span className="tabular-nums font-medium">
                            {formatTime12h(activeSchedule.forbiddenWindows.afterSunrise.start)} –{' '}
                            {formatTime12h(activeSchedule.forbiddenWindows.afterSunrise.end)}
                          </span>
                        </li>
                        <li className="flex justify-between">
                          <span className="text-ink-muted">Before Dhuhr (Zawal)</span>
                          <span className="tabular-nums font-medium">
                            {formatTime12h(activeSchedule.forbiddenWindows.beforeDhuhr.start)} –{' '}
                            {formatTime12h(activeSchedule.forbiddenWindows.beforeDhuhr.end)}
                          </span>
                        </li>
                        <li className="flex justify-between">
                          <span className="text-ink-muted">Before Sunset</span>
                          <span className="tabular-nums font-medium">
                            {formatTime12h(activeSchedule.forbiddenWindows.beforeSunset.start)} –{' '}
                            {formatTime12h(activeSchedule.forbiddenWindows.beforeSunset.end)}
                          </span>
                        </li>
                      </ul>
                      <p className="text-xs text-ink-muted mt-2">
                        Approximate, verify with Imam.
                      </p>
                    </Card>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted pt-1">
                <span>{calcInfoLine}</span>
                <div className="no-print flex flex-wrap gap-3">
                  <Link to="/hijri-calendar" className="text-primary-700 hover:underline font-medium">
                    Hijri Calendar
                  </Link>
                  <Link to="/ramadan" className="text-primary-700 hover:underline font-medium">
                    Ramadan Timetable
                  </Link>
                </div>
              </div>
            </div>
          )
        ) : (
          /* Monthly Printable Timetable Tab */
          <div className="space-y-5">
            <Card className="no-print">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => shiftMonth(-1)}
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Prev
                  </Button>
                  <span className="inline-flex items-center gap-1.5 font-display font-bold text-base px-2">
                    <Calendar className="h-4 w-4 text-primary-700" aria-hidden="true" />
                    {MONTH_NAMES[activeYM.month - 1]} {activeYM.year}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => shiftMonth(1)}
                    aria-label="Next month"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setMonthCursor(null)}>
                    Current Month
                  </Button>
                </div>

                <Button variant="outline" size="sm" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Print Timetable
                </Button>
              </div>
            </Card>

            {monthLoading ? (
              <Card>
                <Skeleton lines={8} />
              </Card>
            ) : monthError ? (
              <ErrorMessage error={monthError} onRetry={refetchMonth} />
            ) : (
              <div className="space-y-3">
                <div className="hidden md:block print-only overflow-x-auto rounded-2xl border border-border bg-surface-card">
                  <table className="w-full text-xs text-left print-timetable-table">
                    <thead className="bg-surface-muted text-ink-muted uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-2 py-2.5">Day</th>
                        <th className="px-2 py-2.5">Fajr (A/J)</th>
                        <th className="px-2 py-2.5">Sunrise</th>
                        <th className="px-2 py-2.5">Zuhr / Jumu&apos;ah</th>
                        <th className="px-2 py-2.5">Asr (A/J)</th>
                        <th className="px-2 py-2.5">Maghrib (A/J)</th>
                        <th className="px-2 py-2.5">Isha (A/J)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border tabular-nums">
                      {(monthData?.days || []).map((day) => {
                        const findP = (name) =>
                          day.prayers.find((p) => p.name === name) ||
                          day.dailyPrayersAll?.find((p) => p.name === name);
                        const fajr = findP(PRAYERS.FAJR);
                        const mid = day.isFriday ? findP(PRAYERS.JUMMAH) : findP(PRAYERS.ZUHR);
                        const asr = findP(PRAYERS.ASR);
                        const maghrib = findP(PRAYERS.MAGHRIB);
                        const isha = findP(PRAYERS.ISHA);

                        return (
                          <tr
                            key={day.date}
                            className={
                              day.isToday
                                ? 'bg-primary-50 font-semibold'
                                : day.isFriday
                                  ? 'bg-accent-50/50'
                                  : ''
                            }
                          >
                            <td className="px-3 py-2 whitespace-nowrap">{day.date}</td>
                            <td className="px-2 py-2">{day.weekday}</td>
                            <td className="px-2 py-2">
                              {fajr ? `${fajr.azaanTime} / ${fajr.jamaatTime}` : '--'}
                            </td>
                            <td className="px-2 py-2">{day.sunrise || '--'}</td>
                            <td className="px-2 py-2">
                              {mid ? `${mid.azaanTime} / ${mid.jamaatTime}` : '--'}
                            </td>
                            <td className="px-2 py-2">
                              {asr ? `${asr.azaanTime} / ${asr.jamaatTime}` : '--'}
                            </td>
                            <td className="px-2 py-2">
                              {maghrib ? `${maghrib.azaanTime} / ${maghrib.jamaatTime}` : '--'}
                            </td>
                            <td className="px-2 py-2">
                              {isha ? `${isha.azaanTime} / ${isha.jamaatTime}` : '--'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="md:hidden no-print space-y-3">
                  {(monthData?.days || []).map((day) => (
                    <Card
                      key={day.date}
                      className={
                        day.isToday
                          ? 'border-primary-400 bg-primary-50/40'
                          : day.isFriday
                            ? 'border-accent-200 bg-accent-50/40'
                            : ''
                      }
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-border">
                        <span className="font-semibold text-sm">
                          {day.date} ({day.weekday})
                        </span>
                        <div className="flex gap-1.5">
                          {day.isToday && <Badge variant="primary">Today</Badge>}
                          {day.isFriday && <Badge variant="accent">Friday</Badge>}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-xs tabular-nums">
                        {day.prayers.map((p) => (
                          <div key={p.name} className="flex justify-between gap-1">
                            <span className="text-ink-muted">{getPrayerLabel(p.name).label}:</span>
                            <span className="font-medium">
                              {p.azaanTime}/{p.jamaatTime}
                            </span>
                          </div>
                        ))}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-ink-muted">{calcInfoLine}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PrayerTimes;
