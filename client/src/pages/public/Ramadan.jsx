import { useCallback, useState } from 'react';
import { ChevronLeft, ChevronRight, Moon, Printer } from 'lucide-react';
import { getRamadanCalendar } from '../../api/ramadan.api.js';
import useFetch from '../../hooks/useFetch.js';
import useSeo from '../../hooks/useSeo.js';
import { formatDateShort } from '../../utils/formatDateLong.js';
import { formatTime12h } from '../../utils/formatTime.js';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import GlassCard from '../../components/public/GlassCard.jsx';
import PageBanner from '../../components/public/PageBanner.jsx';

const Ramadan = () => {
  useSeo({
    title: 'Ramadan Timetable',
    description:
      'Ramadan Sehri end, Fajr Azaan, Iftar, and Taraweeh timetable at MASJID AL-NOOR with local moon-sighting status.',
  });

  const [hijriYear, setHijriYear] = useState(null);

  const fetcher = useCallback(
    ({ signal }) => getRamadanCalendar({ hijriYear, signal }),
    [hijriYear]
  );
  const { data, loading, error, refetch } = useFetch(fetcher, [hijriYear]);

  const activeDay = data?.days?.find((d) => d.isToday) || data?.days?.[0] || null;
  const activeHijriYear = data?.hijriYear;

  return (
    <div>
      <PageBanner
        eyebrow="Blessed Month"
        title="Ramadan Calendar"
        arabicTitle="رمضان المبارك"
        description="Daily Sehri end, Fajr Azaan, Iftar, and Taraweeh schedule."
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

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {loading ? (
          <Card>
            <Skeleton lines={8} />
          </Card>
        ) : error ? (
          <ErrorMessage error={error} onRetry={refetch} />
        ) : data ? (
          <>
            <Card className="no-print">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setHijriYear((activeHijriYear || 1448) - 1)}
                    aria-label="Previous Hijri year"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Prev Year
                  </Button>
                  <span className="font-display font-bold text-base px-2">
                    Ramadan {data.hijriYear} AH
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setHijriYear((activeHijriYear || 1448) + 1)}
                    aria-label="Next Hijri year"
                  >
                    Next Year
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={data.status === 'CONFIRMED' ? 'success' : 'warning'}>
                    {data.status === 'CONFIRMED'
                      ? 'Confirmed by Moon Sighting'
                      : 'Expected — Pending Moon Sighting'}
                  </Badge>
                  <span className="text-xs text-ink-muted">
                    {formatDateShort(data.startDate)} – {formatDateShort(data.endDate)}
                  </span>
                </div>
              </div>
            </Card>

            {/* Today's / Day 1 Highlight */}
            {activeDay && (
              <GlassCard className="border-primary-200 bg-primary-50/75">
                <div className="grid gap-4 sm:grid-cols-3 items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <Moon className="h-4 w-4 text-primary-700" aria-hidden="true" />
                      <span className="text-xs font-semibold uppercase tracking-wider text-primary-800">
                        {activeDay.isToday ? 'Today in Ramadan' : 'Day 1 Preview'}
                      </span>
                    </div>
                    <p className="font-display text-2xl font-bold text-ink mt-1">
                      Day {activeDay.ramadanDay} ({activeDay.weekday})
                    </p>
                    <p className="text-xs text-ink-muted">{formatDateShort(activeDay.date)}</p>
                  </div>

                  <div className="rounded-xl bg-surface-card border border-primary-200 p-3">
                    <span className="text-xs uppercase tracking-wider text-ink-muted block">
                      Sehri Ends
                    </span>
                    <span className="text-2xl font-bold text-primary-900 tabular-nums">
                      {formatTime12h(activeDay.sehriEnd)}
                    </span>
                    <span className="block text-[11px] text-ink-muted">
                      Fajr Azaan {formatTime12h(activeDay.fajrAzaan)}
                    </span>
                  </div>

                  <div className="rounded-xl bg-surface-card border border-accent-200 p-3">
                    <span className="text-xs uppercase tracking-wider text-ink-muted block">
                      Iftar (Maghrib)
                    </span>
                    <span className="text-2xl font-bold text-accent-700 tabular-nums">
                      {formatTime12h(activeDay.iftar)}
                    </span>
                    <span className="block text-[11px] text-ink-muted">
                      {data.taraweehTime
                        ? `Taraweeh ${formatTime12h(data.taraweehTime)}${
                            data.taraweehRakats ? ` (${data.taraweehRakats} rakats)` : ''
                          }`
                        : 'Taraweeh time set by Masjid'}
                    </span>
                  </div>
                </div>
              </GlassCard>
            )}

            <div className="text-xs text-ink-muted flex flex-wrap gap-3">
              <span>{data.lengthNote}</span>
              {data.confirmationSource && (
                <span>• Source: {data.confirmationSource}</span>
              )}
              <span>
                • Sehri precaution: {data.sehriPrecautionMinutes}m, Iftar offset:{' '}
                +{data.iftarOffsetMinutes}m (Imam settings)
              </span>
            </div>

            {/* 29/30-day timetable */}
            <div className="hidden md:block print-only overflow-x-auto rounded-2xl border border-border bg-surface-card">
              <table className="w-full text-sm text-left print-timetable-table">
                <thead className="bg-surface-muted text-ink-muted uppercase text-xs">
                  <tr>
                    <th className="px-4 py-3">Ramadan Day</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Day</th>
                    <th className="px-4 py-3">Sehri End</th>
                    <th className="px-4 py-3">Fajr Azaan</th>
                    <th className="px-4 py-3">Iftar (Maghrib)</th>
                    <th className="px-4 py-3">Taraweeh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {data.days.map((row) => (
                    <tr
                      key={row.ramadanDay}
                      className={
                        row.isToday
                          ? 'bg-primary-50 font-semibold'
                          : row.weekday === 'Fri'
                            ? 'bg-accent-50/40'
                            : ''
                      }
                    >
                      <td className="px-4 py-2.5">Day {row.ramadanDay}</td>
                      <td className="px-4 py-2.5">{row.date}</td>
                      <td className="px-4 py-2.5">{row.weekday}</td>
                      <td className="px-4 py-2.5 font-semibold text-primary-900">
                        {formatTime12h(row.sehriEnd)}
                      </td>
                      <td className="px-4 py-2.5">{formatTime12h(row.fajrAzaan)}</td>
                      <td className="px-4 py-2.5 font-semibold text-accent-800">
                        {formatTime12h(row.iftar)}
                      </td>
                      <td className="px-4 py-2.5">
                        {row.taraweeh ? formatTime12h(row.taraweeh) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden no-print space-y-2.5">
              {data.days.map((row) => (
                <Card key={row.ramadanDay} className={row.isToday ? 'border-primary-400 bg-primary-50/40' : ''}>
                  <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-border">
                    <span className="font-semibold text-sm">
                      Ramadan {row.ramadanDay} • {row.date} ({row.weekday})
                    </span>
                    {row.isToday && <Badge variant="primary">Today</Badge>}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                    <div>
                      <span className="text-ink-muted">Sehri End:</span>{' '}
                      <strong className="text-primary-900">{formatTime12h(row.sehriEnd)}</strong>
                    </div>
                    <div>
                      <span className="text-ink-muted">Iftar:</span>{' '}
                      <strong className="text-accent-800">{formatTime12h(row.iftar)}</strong>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default Ramadan;
