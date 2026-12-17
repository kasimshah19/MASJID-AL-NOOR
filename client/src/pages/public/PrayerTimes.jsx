import { useCallback } from 'react';
import { Printer } from 'lucide-react';
import { getPrayerTimes } from '../../api/prayerTimes.api.js';
import useFetch from '../../hooks/useFetch.js';
import useCountdown from '../../hooks/useCountdown.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { getPrayerLabel } from '../../utils/prayerLabels.js';
import {
  formatCountdown,
  formatDateInTimeZone,
  formatRelativeTime,
  formatTime12h,
} from '../../utils/formatTime.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import PrayerScheduleTable from '../../components/public/PrayerScheduleTable.jsx';

const PrayerTimes = () => {
  useDocumentTitle('Prayer Times');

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
    <div className="space-y-6">
      <PageHeader
        title="Prayer Times"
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
            className="no-print"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print
          </Button>
        }
      />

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
        <div className="space-y-5">
          {isFriday && (
            <div className="flex items-center gap-2 rounded-xl border border-primary-200 bg-primary-50 px-4 py-2.5 text-sm text-primary-900">
              <Badge variant="primary">Friday: Jumu&apos;ah</Badge>
              <span>Jumu&apos;ah Jamaat replaces Zuhr today.</span>
            </div>
          )}

          {nextPrayer && (
            <Card className="border-primary-200 bg-primary-50/70">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary-800">
                      Next Upcoming Prayer
                    </p>
                    {nextPrayer.isTomorrow && <Badge variant="primary">Tomorrow</Badge>}
                  </div>
                  <p className="text-2xl font-extrabold text-ink">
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
                    <p className="text-lg font-semibold text-ink">
                      {formatTime12h(nextPrayer.azaanTime)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-primary-800 font-semibold">
                      Jamaat
                    </p>
                    <p className="text-lg font-bold text-primary-900">
                      {formatTime12h(nextPrayer.jamaatTime)}
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          )}

          <PrayerScheduleTable
            prayers={prayers}
            nextPrayer={nextPrayer}
            isFriday={isFriday}
          />
        </div>
      )}
    </div>
  );
};

export default PrayerTimes;
