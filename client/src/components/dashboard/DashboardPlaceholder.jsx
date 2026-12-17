import { useCallback } from 'react';
import { Check } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { PERMISSIONS } from '../../config/permissions.js';
import { getUserStats } from '../../api/users.api.js';
import useFetch from '../../hooks/useFetch.js';
import PageHeader from '../ui/PageHeader.jsx';
import Card from '../ui/Card.jsx';
import Button from '../ui/Button.jsx';
import RoleBadge from '../ui/RoleBadge.jsx';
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

/**
 * Role dashboard overview showing PageHeader, RoleBadge, admin user counts, and permissions list.
 */
const DashboardPlaceholder = ({ title }) => {
  useDocumentTitle(title);
  const { user, permissions, hasPermission, logout } = useAuth();
  const canViewUsers = hasPermission(PERMISSIONS.USERS_VIEW);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name || 'User'}`}
        description={`${title} • ${user?.email || ''}`}
        actions={
          <>
            <RoleBadge role={user?.role} />
            <Button variant="outline" size="sm" onClick={logout}>
              Logout
            </Button>
          </>
        }
      />

      {canViewUsers && <AdminStatsCards />}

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
