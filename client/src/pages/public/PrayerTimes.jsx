import { useCallback } from 'react';
import { getPrayerTimes } from '../../api/prayerTimes.api.js';
import useFetch from '../../hooks/useFetch.js';
import Card from '../../components/ui/Card.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { formatTime12h } from '../../utils/formatTime.js';

const PrayerTimes = () => {
  const fetcher = useCallback(({ signal }) => getPrayerTimes({ signal }), []);
  const { data, loading, error, refetch } = useFetch(fetcher, []);

  const prayers = data?.prayers || [];
  const nextPrayer = data?.nextPrayer;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">Prayer Times</h1>
        <p className="text-sm text-slate-600">
          Daily Azaan and Jamaat timings at Masjid Al-Noor.
        </p>
      </div>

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
        <Card className="p-0 overflow-hidden">
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="prayer-table-caption"
            className="overflow-x-auto"
          >
            <table className="w-full text-left border-collapse">
              <caption id="prayer-table-caption" className="sr-only">
                Daily prayer Azaan and Jamaat schedule
              </caption>
              <thead className="bg-slate-100 border-b border-slate-200">
                <tr>
                  <th
                    scope="col"
                    className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-700"
                  >
                    Prayer
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-700"
                  >
                    Azaan
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-700"
                  >
                    Jamaat
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {prayers.map((prayer) => {
                  const isNext = nextPrayer?.name === prayer.name;
                  return (
                    <tr
                      key={prayer._id || prayer.name}
                      className={
                        isNext
                          ? 'bg-emerald-50 font-semibold text-emerald-950'
                          : 'bg-white text-slate-800'
                      }
                    >
                      <th scope="row" className="px-6 py-4 text-sm font-semibold">
                        <div className="flex items-center gap-2">
                          <span>{prayer.name}</span>
                          {isNext && (
                            <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-semibold text-white">
                              {nextPrayer.isTomorrow ? 'Next (Tomorrow)' : 'Next'}
                            </span>
                          )}
                        </div>
                      </th>
                      <td className="px-6 py-4 text-sm whitespace-nowrap">
                        {formatTime12h(prayer.azaanTime)}
                      </td>
                      <td className="px-6 py-4 text-sm whitespace-nowrap">
                        {formatTime12h(prayer.jamaatTime)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};

export default PrayerTimes;
