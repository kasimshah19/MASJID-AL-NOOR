import { useCallback } from 'react';
import { Printer } from 'lucide-react';
import { getPrayerTimes } from '../../api/prayerTimes.api.js';
import useFetch from '../../hooks/useFetch.js';
import useCountdown from '../../hooks/useCountdown.js';
import useSeo from '../../hooks/useSeo.js';
import { getPrayerLabel } from '../../utils/prayerLabels.js';
import {
  formatCountdown,
  formatDateInTimeZone,
  formatRelativeTime,
  formatTime12h,
} from '../../utils/formatTime.js';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import PageBanner from '../../components/public/PageBanner.jsx';
import GlassCard from '../../components/public/GlassCard.jsx';
import PrayerScheduleTable from '../../components/public/PrayerScheduleTable.jsx';

const PrayerTimes = () => {
  useSeo({
    title: 'Prayer Times',
    description:
      'Verified daily Azaan and Jamaat prayer timings and Friday Jumuah schedule at MASJID AL-NOOR.',
  });

  const fetcher = useCallback(({ signal }) => getPrayerTimes({ signal }), []);
  const { data, loading, error, refetch } = useFetch(fetcher, []);

  const prayers = data?.prayers || [];
  const nextPrayer = data?.nextPrayer || null;
  const isFriday = Boolean(data?.isFriday);

  const countdown = useCountdown(nextPrayer?.secondsUntil, refetch);
  const nextLabel = nextPrayer ? getPrayerLabel(nextPrayer.name) : null;

  const todayFormatted = data?.serverTime
    ? formatDateInTimeZone(data.serverTime, data.timeZone)
    : '';
  const updatedRelative = data?.lastUpdatedAt
    ? formatRelativeTime(data.lastUpdatedAt)
    : '';

  const descriptionParts = [
    todayFormatted,
    updatedRelative ? `Last updated ${updatedRelative}` : '',
  ].filter(Boolean);

  return (
    <div>
      <PageBanner
        eyebrow="Congregational Salah"
        title="Prayer Times"
        arabicTitle="أوقات الصلاة"
        description={
          descriptionParts.length > 0
            ? descriptionParts.join(' • ')
            : 'Daily Azaan and Jamaat timings at Masjid Al-Noor.'
        }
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

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        {loading ? (
          <div className="space-y-4">
            <Card>
              <Skeleton lines={2} />
            </Card>
            <Card>
              <Skeleton lines={6} />
            </Card>
          </div>
        ) : error ? (
          <ErrorMessage error={error} onRetry={refetch} />
        ) : prayers.length === 0 ? (
          <EmptyState
            title="No prayer times found"
            description="Prayer timings will appear here once configured."
          />
        ) : (
          <div className="space-y-6">
            {isFriday && (
              <div className="flex items-center gap-2 rounded-2xl border border-primary-200 bg-primary-50 px-4 py-3 text-sm text-primary-900">
                <Badge variant="primary">Friday: Jumu&apos;ah</Badge>
                <span>Jumu&apos;ah Jamaat replaces Zuhr today.</span>
              </div>
            )}

            {nextPrayer && (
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
                      <p
                        className="font-arabic text-xl text-primary-800"
                        dir="rtl"
                        lang="ar"
                      >
                        {nextLabel.arabic}
                      </p>
                    )}
                  </div>

                  <div className="flex gap-6 sm:gap-8">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-ink-muted">
                        Azaan
                      </p>
                      <p className="text-lg font-semibold text-ink tabular-nums">
                        {formatTime12h(nextPrayer.azaanTime)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-primary-800 font-semibold">
                        Jamaat
                      </p>
                      <p className="text-lg font-bold text-primary-900 tabular-nums">
                        {formatTime12h(nextPrayer.jamaatTime)}
                      </p>
                    </div>
                  </div>
                </div>
              </GlassCard>
            )}

            <PrayerScheduleTable
              prayers={prayers}
              nextPrayer={nextPrayer}
              isFriday={isFriday}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default PrayerTimes;
