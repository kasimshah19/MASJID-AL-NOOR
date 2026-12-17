import { useCallback } from 'react';
import useAuth from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../config/permissions.js';
import { getUserStats } from '../../api/users.api.js';
import useFetch from '../../hooks/useFetch.js';
import Card from '../ui/Card.jsx';
import Spinner from '../ui/Spinner.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';

const PERMISSION_LABELS = {
  [PERMISSIONS.DASHBOARD_VIEW]: 'Access your personal dashboard',
  [PERMISSIONS.PROFILE_EDIT_OWN]: 'Manage your own profile details (Phase 8)',
  [PERMISSIONS.PRAYER_VIEW]: 'View daily prayer and Jumuah schedules',
  [PERMISSIONS.PRAYER_UPDATE]: 'Update Azaan and Jamaat timings (Phase 5)',
  [PERMISSIONS.ANNOUNCEMENT_CREATE]: 'Publish community announcements (Phase 6)',
  [PERMISSIONS.ANNOUNCEMENT_DELETE_ANY]: 'Moderate or delete any announcement (Phase 6)',
  [PERMISSIONS.USERS_VIEW]: 'View registered community accounts',
  [PERMISSIONS.USERS_MANAGE]: 'Activate or deactivate user accounts',
  [PERMISSIONS.ROLES_ASSIGN]: 'Assign roles to users',
  [PERMISSIONS.SETTINGS_MANAGE]: 'Configure masjid settings (Phase 7)',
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
        <Card key={item.label} className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {item.label}
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{item.value}</p>
        </Card>
      ))}
    </div>
  );
};

/**
 * Role dashboard overview showing welcome header, admin user counts, and permissions list.
 */
const DashboardPlaceholder = ({ title }) => {
  const { user, permissions, hasPermission, logout } = useAuth();
  const canViewUsers = hasPermission(PERMISSIONS.USERS_VIEW);

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              {title}
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              Welcome, {user?.name || 'User'}
            </h1>
            <p className="text-sm text-slate-600">{user?.email}</p>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              {user?.role}
            </span>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </Card>

      {canViewUsers && <AdminStatsCards />}

      <Card className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">What you can do</h2>
        {permissions.length === 0 ? (
          <p className="text-sm text-slate-500">No permissions assigned.</p>
        ) : (
          <ul className="space-y-2 text-sm text-slate-700">
            {permissions.map((perm) => (
              <li key={perm} className="flex items-start gap-2">
                <span aria-hidden="true" className="text-emerald-700 font-bold">
                  ✓
                </span>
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
