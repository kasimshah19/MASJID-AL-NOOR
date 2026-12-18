import { useCallback, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getHijriCalendarMonth } from '../../api/calendar.api.js';
import useFetch from '../../hooks/useFetch.js';
import useSeo from '../../hooks/useSeo.js';
import { formatDateLong } from '../../utils/formatDateLong.js';
import { CALENDAR_WEEK_STARTS, formatHijriDate } from '../../utils/hijriLabels.js';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import PageBanner from '../../components/public/PageBanner.jsx';

const GREGORIAN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const EVENT_DOT_COLORS = {
  eid: 'bg-accent-600',
  occasion: 'bg-primary-600',
  sunnah_fast: 'bg-sky-500',
};

const HijriCalendar = () => {
  useSeo({
    title: 'Hijri Calendar',
    description:
      'Interactive Gregorian and Hijri lunar calendar with moon-sighting confirmation status and Islamic occasions.',
  });

  const [cursor, setCursor] = useState(() => {
    const cur = new Date();
    return {
      year: cur.getFullYear(),
      month: cur.getMonth() + 1,
    };
  });
  const [includeSunnahFasts, setIncludeSunnahFasts] = useState(true);
  const [selectedDayIdx, setSelectedDayIdx] = useState(null);
  const cellRefs = useRef([]);

  const fetcher = useCallback(
    ({ signal }) =>
      getHijriCalendarMonth({
        year: cursor.year,
        month: cursor.month,
        includeSunnahFasts,
        signal,
      }),
    [cursor.year, cursor.month, includeSunnahFasts]
  );

  const { data, loading, error, refetch } = useFetch(fetcher, [
    cursor.year,
    cursor.month,
    includeSunnahFasts,
  ]);

  const shiftMonth = (delta) => {
    const dt = new Date(Date.UTC(cursor.year, cursor.month - 1 + delta, 1));
    setCursor({
      year: dt.getUTCFullYear(),
      month: dt.getUTCMonth() + 1,
    });
    setSelectedDayIdx(null);
  };

  const resetToday = () => {
    const cur = new Date();
    setCursor({ year: cur.getFullYear(), month: cur.getMonth() + 1 });
    setSelectedDayIdx(null);
  };

  const days = data?.days || [];
  const leadingBlanks = data?.firstWeekdayIndex ?? 0;

  const activeDay =
    (selectedDayIdx !== null && days[selectedDayIdx]) ||
    days.find((d) => d.isToday) ||
    days[0] ||
    null;

  const handleCellKeyDown = (e, idx) => {
    let targetIdx = null;
    if (e.key === 'ArrowRight') targetIdx = idx + 1;
    else if (e.key === 'ArrowLeft') targetIdx = idx - 1;
    else if (e.key === 'ArrowDown') targetIdx = idx + 7;
    else if (e.key === 'ArrowUp') targetIdx = idx - 7;
    else if (e.key === 'Home') targetIdx = 0;
    else if (e.key === 'End') targetIdx = days.length - 1;

    if (targetIdx !== null) {
      e.preventDefault();
      if (targetIdx >= 0 && targetIdx < days.length) {
        setSelectedDayIdx(targetIdx);
        cellRefs.current[targetIdx]?.focus();
      }
    }
  };

  return (
    <div>
      <PageBanner
        eyebrow="Lunar Dates & Events"
        title="Hijri Calendar"
        arabicTitle="التقويم الهجري"
        description="Moon-sighting confirmed dates and upcoming Islamic occasions."
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Prev
              </Button>
              <span className="font-display font-bold text-lg px-2">
                {GREGORIAN_MONTHS[cursor.month - 1]} {cursor.year}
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
              <Button variant="ghost" size="sm" onClick={resetToday}>
                Today
              </Button>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={includeSunnahFasts}
                onChange={(e) => setIncludeSunnahFasts(e.target.checked)}
                className="h-4 w-4 rounded border-border-strong text-primary-700"
              />
              <span>Show Mon/Thu Sunnah fasts</span>
            </label>
          </div>
        </Card>

        {loading ? (
          <Card>
            <Skeleton lines={8} />
          </Card>
        ) : error ? (
          <ErrorMessage error={error} onRetry={refetch} />
        ) : data ? (
          <>
            {/* Confirmation Status Bar */}
            <div className="flex flex-wrap gap-2">
              {data.hijriMonths.map((hm) => (
                <div
                  key={`${hm.hijriYear}-${hm.hijriMonth}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-card px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold text-ink">
                    {hm.monthName?.en} {hm.hijriYear} AH
                  </span>
                  <Badge variant={hm.confirmed ? 'success' : 'warning'}>
                    {hm.confirmed
                      ? `Confirmed (${hm.confirmationSource || 'Masjid'})`
                      : 'Expected'}
                  </Badge>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Calendar Grid */}
              <div className="lg:col-span-8">
                <Card className="p-2 sm:p-4">
                  <div
                    role="grid"
                    aria-label={`${GREGORIAN_MONTHS[data.month - 1]} ${data.year} Hijri Calendar`}
                    className="grid grid-cols-7 gap-1 sm:gap-1.5"
                  >
                    {CALENDAR_WEEK_STARTS.map((dayName) => (
                      <div
                        key={dayName}
                        role="columnheader"
                        className={`text-center py-1.5 text-xs font-semibold uppercase tracking-wide ${
                          dayName === 'Fri' ? 'text-primary-800' : 'text-ink-muted'
                        }`}
                      >
                        {dayName}
                      </div>
                    ))}

                    {Array.from({ length: leadingBlanks }).map((_, i) => (
                      <div key={`blank-${i}`} aria-hidden="true" className="min-h-[54px] sm:min-h-[68px]" />
                    ))}

                    {days.map((day, idx) => {
                      const isSelected = activeDay?.date === day.date;
                      const fullAria = `${formatDateLong(day.date)} — ${formatHijriDate(day.hijri)}${
                        day.hijri.confirmed ? '' : ' (Expected)'
                      }`;

                      return (
                        <button
                          key={day.date}
                          ref={(el) => {
                            cellRefs.current[idx] = el;
                          }}
                          type="button"
                          role="gridcell"
                          aria-label={fullAria}
                          aria-selected={isSelected}
                          onClick={() => setSelectedDayIdx(idx)}
                          onKeyDown={(e) => handleCellKeyDown(e, idx)}
                          className={`min-h-[54px] sm:min-h-[68px] rounded-xl border p-1 sm:p-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                            day.isToday
                              ? 'border-primary-600 bg-primary-50 ring-2 ring-primary-500/40'
                              : isSelected
                                ? 'border-primary-400 bg-surface-muted'
                                : day.isFriday
                                  ? 'border-border bg-accent-50/40 hover:bg-accent-50'
                                  : 'border-border bg-surface-card hover:bg-surface-muted'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1 w-full">
                            <span className="text-xs sm:text-sm font-bold text-ink tabular-nums">
                              {day.gregorianDay}
                            </span>
                            <span className="text-[10px] sm:text-xs font-medium text-primary-800 tabular-nums">
                              {day.hijri.day}
                            </span>
                          </div>

                          {day.events?.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {day.events.slice(0, 3).map((ev) => (
                                <span
                                  key={ev.key}
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    EVENT_DOT_COLORS[ev.kind] || 'bg-primary-600'
                                  }`}
                                  aria-hidden="true"
                                />
                              ))}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </Card>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted mt-3 px-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-accent-600" aria-hidden="true" />
                    Eid
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-primary-600" aria-hidden="true" />
                    Islamic Occasion
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-sky-500" aria-hidden="true" />
                    Sunnah Fast Marker
                  </span>
                </div>
              </div>

              {/* Selected Day Detail Panel */}
              <div className="lg:col-span-4">
                <Card>
                  {activeDay ? (
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          Selected Date
                        </p>
                        <h2 className="font-display text-xl font-bold text-ink mt-1">
                          {formatDateLong(activeDay.date)}
                        </h2>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <p className="text-sm font-semibold text-primary-800">
                            {formatHijriDate(activeDay.hijri)}
                          </p>
                          <Badge
                            variant={activeDay.hijri.confirmed ? 'success' : 'warning'}
                          >
                            {activeDay.hijri.confirmed ? 'Confirmed' : 'Expected'}
                          </Badge>
                        </div>
                        <p
                          className="font-arabic text-xl text-primary-700 mt-1"
                          lang="ar"
                          dir="rtl"
                        >
                          {activeDay.hijri.monthName?.ar}
                        </p>
                      </div>

                      <div className="border-t border-border pt-3 space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          Noted Events
                        </h3>
                        {activeDay.events?.length > 0 ? (
                          <ul className="space-y-1.5 text-sm">
                            {activeDay.events.map((ev) => (
                              <li
                                key={ev.key}
                                className="flex items-center gap-2 rounded-lg bg-surface-muted px-2.5 py-1.5"
                              >
                                <span
                                  className={`h-2 w-2 rounded-full shrink-0 ${
                                    EVENT_DOT_COLORS[ev.kind] || 'bg-primary-600'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span>{ev.label}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-ink-muted">
                            No special calendar events on this date.
                          </p>
                        )}
                      </div>
                    </div>
                  ) : null}
                </Card>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default HijriCalendar;
