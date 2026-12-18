import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, Megaphone, Plus } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import useFetch from '../../hooks/useFetch.js';
import useCountdown from '../../hooks/useCountdown.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { PERMISSIONS } from '../../config/permissions.js';
import { getUserStats } from '../../api/users.api.js';
import { getPrayerTimes } from '../../api/prayerTimes.api.js';
import { list as listAnnouncements } from '../../api/announcements.api.js';
import { getPrayerLabel } from '../../utils/prayerLabels.js';
import { formatDate } from '../../utils/formatDate.js';
import { formatCountdown, formatTime12h } from '../../utils/formatTime.js';
import AnnouncementBadge from '../public/AnnouncementBadge.jsx';
import Can from '../auth/Can.jsx';
import PageHeader from '../ui/PageHeader.jsx';
import Card from '../ui/Card.jsx';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import RoleBadges from '../ui/RoleBadges.jsx';
import Spinner from '../ui/Spinner.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';

const PERMISSION_LABELS = {
  [PERMISSIONS.DASHBOARD_VIEW]: 'Access your personal dashboard',
  [PERMISSIONS.PROFILE_UPDATE_OWN]: 'Manage your own profile details',
  [PERMISSIONS.PRAYERS_READ]: 'View daily prayer and Jumuah schedules',
  [PERMISSIONS.PRAYERS_UPDATE]: 'Update Azaan and Jamaat timings',
  [PERMISSIONS.ANNOUNCEMENTS_CREATE]: 'Publish community announcements',
  [PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN]: 'Edit your own announcements',
  [PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY]: 'Edit any community announcement',
  [PERMISSIONS.ANNOUNCEMENTS_DELETE_ANY]: 'Move any announcement to Deleted',
  [PERMISSIONS.ANNOUNCEMENTS_RESTORE]: 'View Deleted tab and restore announcements',
  [PERMISSIONS.USERS_READ]: 'View registered community accounts',
  [PERMISSIONS.USERS_CREATE]: 'Create new user accounts',
  [PERMISSIONS.USERS_UPDATE]: 'Edit user account details',
  [PERMISSIONS.USERS_DEACTIVATE]: 'Activate or deactivate user accounts',
  [PERMISSIONS.USERS_RESET_PASSWORD]: 'Reset user passwords',
  [PERMISSIONS.USERS_ASSIGN_ROLES]: 'Assign multi-role sets to users',
  [PERMISSIONS.ROLES_READ]: 'View role catalog and permissions matrix',
  [PERMISSIONS.SETTINGS_MANAGE]: 'Configure masjid info, contact links, and images',
  [PERMISSIONS.AUDIT_LOGS_READ]: 'Inspect immutable system audit logs',
};

const AdminStatsCards = () => {
  const fetchStats = useCallback(({ signal }) => getUserStats({ signal }), []);
  const { data: stats, loading, error, refetch } = useFetch(fetchStats, []);

  if (loading) {
    return (
      <Card>
        <Spinner label="Loading user counts..." />
      </Card>
    );
  }

  if (error) {
    return <ErrorMessage error={error} onRetry={refetch} />;
  }

  const statItems = [
    { label: 'Total Users', value: stats?.total ?? 0 },
    { label: 'Admins', value: stats?.admins ?? 0 },
    { label: 'Imams', value: stats?.imams ?? 0 },
    { label: 'Members', value: stats?.members ?? 0 },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {statItems.map((item) => (
        <Card key={item.label} padding="sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            {item.label}
          </p>
          <p className="mt-1 text-2xl font-extrabold text-ink">{item.value}</p>
        </Card>
      ))}
    </div>
  );
};

const TodaysPrayerCard = () => {
  const fetcher = useCallback(({ signal }) => getPrayerTimes({ signal }), []);
  const { data, loading, error, refetch } = useFetch(fetcher, []);
  const nextPrayer = data?.nextPrayer || null;
  const countdown = useCountdown(nextPrayer?.secondsUntil, refetch);
  const nextLabel = nextPrayer ? getPrayerLabel(nextPrayer.name) : null;

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">Today&apos;s Prayer Times</h2>
        </div>
        <div className="flex items-center gap-2">
          <Button to="/prayer-times" variant="outline" size="sm">
            Public Schedule
          </Button>
          <Can permission={PERMISSIONS.PRAYERS_UPDATE}>
            <Button to="/dashboard/prayer-times" size="sm">
              Edit timings
            </Button>
          </Can>
        </div>
      </div>

      {loading ? (
        <Spinner label="Loading prayer times..." />
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : nextPrayer ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary-200 bg-primary-50/70 px-4 py-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary-800">
                  Next Prayer
                </span>
                {nextPrayer.isTomorrow && <Badge variant="primary">Tomorrow</Badge>}
              </div>
              <p className="text-lg font-bold text-ink">
                {nextLabel?.label} in {formatCountdown(countdown)}
              </p>
            </div>
            <div className="flex gap-5 text-sm">
              <div>
                <p className="text-xs text-ink-muted">Azaan</p>
                <p className="font-semibold text-ink">
                  {formatTime12h(nextPrayer.azaanTime)}
                </p>
              </div>
              <div>
                <p className="text-xs text-primary-800 font-semibold">Jamaat</p>
                <p className="font-bold text-primary-900">
                  {formatTime12h(nextPrayer.jamaatTime)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {(data?.prayers || []).map((prayer) => {
              const info = getPrayerLabel(prayer.name);
              return (
                <div
                  key={prayer.name}
                  className="rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-ink">{info.label}</p>
                  <p className="text-ink-muted">
                    A: {formatTime12h(prayer.azaanTime)}
                  </p>
                  <p className="font-semibold text-primary-800">
                    J: {formatTime12h(prayer.jamaatTime)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </Card>
  );
};

const RecentAnnouncementsCard = ({ canCreate }) => {
  const fetcher = useCallback(
    ({ signal }) =>
      listAnnouncements(
        {
          page: 1,
          limit: 3,
          mine: canCreate ? 'true' : undefined,
        },
        { signal }
      ),
    [canCreate]
  );

  const { data, loading, error, refetch } = useFetch(fetcher, [canCreate]);
  const items = data?.data || [];

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-primary-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">
            {canCreate ? 'Your Recent Announcements' : 'Latest Announcements'}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {canCreate ? (
            <>
              <Button to="/dashboard/announcements" variant="outline" size="sm">
                Manage all
              </Button>
              <Button to="/dashboard/announcements/new" size="sm">
                <Plus className="h-4 w-4" aria-hidden="true" />
                New announcement
              </Button>
            </>
          ) : (
            <Button to="/announcements" variant="outline" size="sm">
              View all
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <Spinner label="Loading announcements..." />
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : items.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {canCreate
            ? 'You have not authored any announcements yet.'
            : 'No community announcements posted yet.'}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item._id} className="py-2.5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <AnnouncementBadge category={item.category} />
                  <Link
                    to={
                      canCreate
                        ? `/dashboard/announcements/${item._id}/edit`
                        : `/announcements/${item._id}`
                    }
                    className="text-sm font-semibold text-ink hover:text-primary-700 hover:underline truncate"
                  >
                    {item.title}
                  </Link>
                </div>
                <span className="text-xs text-ink-muted whitespace-nowrap">
                  {formatDate(item.createdAt)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};

/**
 * Role dashboard overview showing PageHeader, RoleBadge, today's prayer times,
 * admin user counts, and permissions list.
 */
const DashboardPlaceholder = ({ title }) => {
  useDocumentTitle(title);
  const { user, permissions, hasPermission, logout } = useAuth();
  const canViewUsers = hasPermission(PERMISSIONS.USERS_READ);
  const canViewPrayers = hasPermission(PERMISSIONS.PRAYERS_READ);
  const canCreateAnnouncements = hasPermission(PERMISSIONS.ANNOUNCEMENTS_CREATE);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name || 'User'}`}
        description={`${title} • ${user?.email || ''}`}
        actions={
          <>
            <RoleBadges user={user} />
            <Button variant="outline" size="sm" onClick={logout}>
              Logout
            </Button>
          </>
        }
      />

      {canViewUsers && <AdminStatsCards />}
      {canViewPrayers && <TodaysPrayerCard />}
      <RecentAnnouncementsCard canCreate={canCreateAnnouncements} />

      <Card className="space-y-3">
        <h2 className="text-base font-bold text-ink">What you can do</h2>
        {permissions.length === 0 ? (
          <p className="text-sm text-ink-muted">No permissions assigned.</p>
        ) : (
          <ul className="space-y-2 text-sm text-ink-muted">
            {permissions.map((perm) => (
              <li key={perm} className="flex items-start gap-2">
                <Check
                  className="h-4 w-4 shrink-0 text-primary-700 mt-0.5"
                  aria-hidden="true"
                />
                <span>{PERMISSION_LABELS[perm] || perm}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default DashboardPlaceholder;
