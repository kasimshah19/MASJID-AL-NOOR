import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getSettings } from '../../api/settings.api.js';
import { getPrayerTimes } from '../../api/prayerTimes.api.js';
import { list as listAnnouncements } from '../../api/announcements.api.js';
import { DAILY_PRAYER_ORDER, PRAYERS } from '../../config/permissions.js';
import useFetch from '../../hooks/useFetch.js';
import useCountdown from '../../hooks/useCountdown.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { getPrayerLabel } from '../../utils/prayerLabels.js';
import { formatDate } from '../../utils/formatDate.js';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import AnnouncementBadge from '../../components/public/AnnouncementBadge.jsx';
import { formatCountdown, formatTime12h } from '../../utils/formatTime.js';

const Home = () => {
  useDocumentTitle('Home');

  const fetchSettings = useCallback(({ signal }) => getSettings({ signal }), []);
  const fetchPrayers = useCallback(({ signal }) => getPrayerTimes({ signal }), []);
  const fetchLatestAnnouncements = useCallback(
    ({ signal }) => listAnnouncements({ page: 1, limit: 3 }, { signal }),
    []
  );
  const fetchUpcomingPrograms = useCallback(
    ({ signal }) =>
      listAnnouncements(
        { page: 1, limit: 3, upcoming: 'true', sort: 'eventDate' },
        { signal }
      ),
    []
  );

  const settingsState = useFetch(fetchSettings, []);
  const prayersState = useFetch(fetchPrayers, []);
  const announcementsState = useFetch(fetchLatestAnnouncements, []);
  const programsState = useFetch(fetchUpcomingPrograms, []);

  const settings = settingsState.data;
  const prayerData = prayersState.data;
  const prayers = prayerData?.prayers || [];
  const nextPrayer = prayerData?.nextPrayer || null;
  const isFriday = Boolean(prayerData?.isFriday);

  const countdown = useCountdown(nextPrayer?.secondsUntil, prayersState.refetch);
  const nextLabel = nextPrayer ? getPrayerLabel(nextPrayer.name) : null;

  const byName = new Map(prayers.map((p) => [p.name, p]));
  const todaysCompactPrayers = DAILY_PRAYER_ORDER.map((name) => {
    if (isFriday && name === PRAYERS.ZUHR && byName.has(PRAYERS.JUMMAH)) {
      return byName.get(PRAYERS.JUMMAH);
    }
    return byName.get(name);
  }).filter(Boolean);

  const announcements = announcementsState.data?.data || [];
  const upcomingPrograms = programsState.data?.data || [];

  return (
    <div className="space-y-8">
      <Card className="bg-gradient-to-br from-primary-900 to-primary-800 text-white border-primary-900">
        {settingsState.loading ? (
          <div className="py-6 space-y-3 max-w-md mx-auto">
            <Skeleton className="h-8 bg-primary-700/60" />
            <Skeleton className="h-5 bg-primary-700/60 w-2/3 mx-auto" />
          </div>
        ) : settingsState.error ? (
          <ErrorMessage error={settingsState.error} onRetry={settingsState.refetch} />
        ) : (
          <div className="text-center space-y-4 py-2">
            <p
              className="font-arabic text-4xl sm:text-5xl font-bold text-primary-100"
              dir="rtl"
              lang="ar"
            >
              {settings?.arabicName || 'مسجد النور'}
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              {settings?.name || 'MASJID AL-NOOR'}
            </h1>
            {settings?.tagline && (
              <p className="text-sm uppercase tracking-widest text-accent-200 font-semibold">
                {settings.tagline}
              </p>
            )}
            {settings?.welcomeMessage && (
              <p className="max-w-2xl mx-auto text-sm sm:text-base text-primary-50/95 leading-relaxed">
                {settings.welcomeMessage}
              </p>
            )}
          </div>
        )}
      </Card>

      <section aria-labelledby="next-prayer-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="next-prayer-heading" className="text-lg font-bold text-ink">
            Next Upcoming Prayer
          </h2>
          <Link
            to="/prayer-times"
            className="text-sm font-medium text-primary-700 hover:underline"
          >
            View full timetable
          </Link>
        </div>

        {prayersState.loading ? (
          <Card>
            <Skeleton lines={3} />
          </Card>
        ) : prayersState.error ? (
          <ErrorMessage error={prayersState.error} onRetry={prayersState.refetch} />
        ) : nextPrayer ? (
          <div className="space-y-3">
            <Card className="border-primary-200 bg-primary-50/60">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary-800">
                      Next Jamaat
                    </span>
                    {nextPrayer.isTomorrow && (
                      <Badge variant="primary">Tomorrow</Badge>
                    )}
                  </div>
                  <p className="text-2xl font-bold text-ink mt-1">
                    {nextLabel?.label} in {formatCountdown(countdown)}
                  </p>
                </div>

                <div className="flex gap-6 sm:gap-8">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-ink-muted">Azaan</p>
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

            {todaysCompactPrayers.length > 0 && (
              <Card padding="sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Today&apos;s timings (Jamaat)
                  </p>
                  <Link
                    to="/prayer-times"
                    className="text-xs font-semibold text-primary-700 hover:underline"
                  >
                    Full schedule →
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                  {todaysCompactPrayers.map((p) => {
                    const info = getPrayerLabel(p.name);
                    const isNext = nextPrayer.name === p.name;
                    return (
                      <div
                        key={p.name}
                        className={`rounded-lg border px-2.5 py-2 ${
                          isNext
                            ? 'border-primary-300 bg-primary-50'
                            : 'border-border bg-surface'
                        }`}
                      >
                        <p className="text-xs font-semibold text-ink-muted">
                          {info.label}
                        </p>
                        <p className="text-sm font-bold text-ink">
                          {formatTime12h(p.jamaatTime)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}
          </div>
        ) : (
          <EmptyState
            title="No prayer schedule available"
            description="Prayer times have not been configured yet."
          />
        )}
      </section>

      <section aria-labelledby="latest-announcements-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="latest-announcements-heading" className="text-lg font-bold text-ink">
            Latest Announcements
          </h2>
          <Link
            to="/announcements"
            className="text-sm font-medium text-primary-700 hover:underline"
          >
            All announcements
          </Link>
        </div>

        {announcementsState.loading ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Card key={i}>
                <Skeleton lines={4} />
              </Card>
            ))}
          </div>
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
                <Link
                  to={`/announcements/${item._id}`}
                  className="block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
                >
                  <Card
                    className={`h-full flex flex-col justify-between gap-4 transition-colors hover:border-primary-300 ${
                      item.isPinned ? 'border-accent-300 bg-accent-50/40' : ''
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <AnnouncementBadge category={item.category} />
                        {item.isPinned && <Badge variant="primary">Pinned</Badge>}
                      </div>
                      <h3 className="text-base font-bold text-ink">{item.title}</h3>
                      <p className="text-sm text-ink-muted line-clamp-3">{item.content}</p>
                    </div>

                    <div className="pt-3 border-t border-border text-xs text-ink-muted flex items-center justify-between gap-2">
                      <span>{item.author?.name || 'Masjid Admin'}</span>
                      <span>{formatDate(item.createdAt)}</span>
                    </div>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {upcomingPrograms.length > 0 && (
        <section aria-labelledby="upcoming-programs-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="upcoming-programs-heading" className="text-lg font-bold text-ink">
              Upcoming Programs
            </h2>
            <Link
              to="/announcements?upcoming=true"
              className="text-sm font-medium text-primary-700 hover:underline"
            >
              View programs
            </Link>
          </div>

          <ul className="grid gap-4 sm:grid-cols-3">
            {upcomingPrograms.map((program) => (
              <li key={program._id}>
                <Link
                  to={`/announcements/${program._id}`}
                  className="block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
                >
                  <Card className="h-full border-primary-200 bg-primary-50/40 space-y-2 hover:border-primary-300 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <AnnouncementBadge category={program.category} />
                      <span className="text-xs font-semibold text-primary-800">
                        {formatDate(program.eventDate)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-ink">{program.title}</h3>
                    <p className="text-xs text-ink-muted line-clamp-2">
                      {program.content}
                    </p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default Home;
