import { useCallback } from 'react';
import { getPrayerTimes } from '../../api/prayerTimes.api.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Table from '../../components/ui/Table.jsx';
import { formatTime12h } from '../../utils/formatTime.js';

const PrayerTimes = () => {
  useDocumentTitle('Prayer Times');

  const fetcher = useCallback(({ signal }) => getPrayerTimes({ signal }), []);
  const { data, loading, error, refetch } = useFetch(fetcher, []);

  const prayers = data?.prayers || [];
  const nextPrayer = data?.nextPrayer;

  const columns = [
    {
      key: 'name',
      header: 'Prayer',
      render: (prayer) => {
        const isNext = nextPrayer?.name === prayer.name;
        return (
          <div className="flex items-center gap-2">
            <span>{prayer.name}</span>
            {isNext && (
              <Badge variant="primary">
                {nextPrayer.isTomorrow ? 'Next (Tomorrow)' : 'Next'}
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      key: 'azaanTime',
      header: 'Azaan',
      className: 'whitespace-nowrap',
      render: (prayer) => formatTime12h(prayer.azaanTime),
    },
    {
      key: 'jamaatTime',
      header: 'Jamaat',
      className: 'whitespace-nowrap',
      render: (prayer) => formatTime12h(prayer.jamaatTime),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prayer Times"
        description="Daily Azaan and Jamaat timings at Masjid Al-Noor."
      />

      {loading ? (
        <Card>
          <Spinner label="Loading prayer timetable..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : prayers.length === 0 ? (
        <EmptyState
          title="No prayer times found"
          description="Prayer timings will appear here once configured."
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <Table
            caption="Daily prayer Azaan and Jamaat schedule"
            columns={columns}
            data={prayers}
            rowKey={(row) => row._id || row.name}
            rowClassName={(row) =>
              nextPrayer?.name === row.name
                ? 'bg-primary-50 font-semibold text-primary-950'
                : 'bg-surface-card text-ink'
            }
          />
        </Card>
      )}
    </div>
  );
};

export default PrayerTimes;
