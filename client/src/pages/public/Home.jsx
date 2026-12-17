import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getSettings } from '../../api/settings.api.js';
import { getPrayerTimes } from '../../api/prayerTimes.api.js';
import { getAnnouncements } from '../../api/announcements.api.js';
import useFetch from '../../hooks/useFetch.js';
import Card from '../../components/ui/Card.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { formatDate, formatTime12h } from '../../utils/formatTime.js';

const CATEGORY_STYLES = {
  NOTICE: 'bg-amber-100 text-amber-900',
  UPDATE: 'bg-sky-100 text-sky-900',
  PROGRAM: 'bg-emerald-100 text-emerald-900',
};

const Home = () => {
  const fetchSettings = useCallback(({ signal }) => getSettings({ signal }), []);
  const fetchPrayers = useCallback(({ signal }) => getPrayerTimes({ signal }), []);
  const fetchLatestAnnouncements = useCallback(
    ({ signal }) => getAnnouncements({ page: 1, limit: 3 }, { signal }),
    []
  );

  const settingsState = useFetch(fetchSettings, []);
  const prayersState = useFetch(fetchPrayers, []);
  const announcementsState = useFetch(fetchLatestAnnouncements, []);

  const settings = settingsState.data;
  const nextPrayer = prayersState.data?.nextPrayer;
  const announcements = announcementsState.data?.data || [];

  return (
    <div className="space-y-8">
      {/* Hero / Masjid Welcome */}
      <Card className="bg-gradient-to-br from-emerald-900 to-emerald-800 text-white border-emerald-900">
        {settingsState.loading ? (
          <div className="py-6 text-center text-emerald-100 text-sm">
            Loading masjid details...
          </div>
        ) : settingsState.error ? (
          <ErrorMessage error={settingsState.error} onRetry={settingsState.refetch} />
        ) : (
          <div className="text-center space-y-4 py-2">
            <p
              className="font-arabic text-4xl sm:text-5xl font-bold text-emerald-100"
              dir="rtl"
              lang="ar"
            >
              {settings?.arabicName || 'مسجد النور'}
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              {settings?.name || 'MASJID AL-NOOR'}
            </h1>
            {settings?.tagline && (
              <p className="text-sm uppercase tracking-widest text-emerald-200 font-semibold">
                {settings.tagline}
              </p>
            )}
            {settings?.welcomeMessage && (
              <p className="max-w-2xl mx-auto text-sm sm:text-base text-emerald-50/95 leading-relaxed">
                {settings.welcomeMessage}
              </p>
            )}
          </div>
        )}
      </Card>

      {/* Next Prayer Highlight */}
      <section aria-labelledby="next-prayer-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="next-prayer-heading" className="text-lg font-bold text-slate-900">
            Next Upcoming Prayer
          </h2>
          <Link
            to="/prayer-times"
            className="text-sm font-medium text-emerald-700 hover:underline"
          >
            View full timetable
          </Link>
        </div>

        {prayersState.loading ? (
          <Card>
            <Spinner label="Loading prayer times..." />
          </Card>
        ) : prayersState.error ? (
          <ErrorMessage error={prayersState.error} onRetry={prayersState.refetch} />
        ) : nextPrayer ? (
          <Card className="border-emerald-200 bg-emerald-50/60">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Next Jamaat
                  </span>
                  {nextPrayer.isTomorrow && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                      Tomorrow
                    </span>
                  )}
                </div>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {nextPrayer.name}
                </p>
              </div>

              <div className="flex gap-6 sm:gap-8">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Azaan</p>
                  <p className="text-lg font-semibold text-slate-800">
                    {formatTime12h(nextPrayer.azaanTime)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-emerald-700 font-semibold">
                    Jamaat
                  </p>
                  <p className="text-lg font-bold text-emerald-900">
                    {formatTime12h(nextPrayer.jamaatTime)}
                  </p>
                </div>
              </div>
            </div>
          </Card>
        ) : (
          <EmptyState
            title="No prayer schedule available"
            description="Prayer times have not been configured yet."
          />
        )}
      </section>

      {/* Latest 3 Announcements */}
      <section aria-labelledby="latest-announcements-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="latest-announcements-heading" className="text-lg font-bold text-slate-900">
            Latest Announcements
          </h2>
          <Link
            to="/announcements"
            className="text-sm font-medium text-emerald-700 hover:underline"
          >
            All announcements
          </Link>
        </div>

        {announcementsState.loading ? (
          <Card>
            <Spinner label="Loading announcements..." />
          </Card>
        ) : announcementsState.error ? (
          <ErrorMessage
            error={announcementsState.error}
            onRetry={announcementsState.refetch}
          />
        ) : announcements.length === 0 ? (
          <EmptyState
            title="No announcements yet"
            description="Community notices and programs will appear here."
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-3">
            {announcements.map((item) => (
              <li key={item._id}>
                <Card className="h-full flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          CATEGORY_STYLES[item.category] || 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {item.category}
                      </span>
                      {item.isPinned && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          Pinned
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                    <p className="text-sm text-slate-600 line-clamp-3">{item.content}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between gap-2">
                    <span>{item.author?.name || 'Masjid Admin'}</span>
                    <span>{formatDate(item.createdAt)}</span>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default Home;
