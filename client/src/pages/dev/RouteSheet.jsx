import useAuth from '../../hooks/useAuth.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import {
  PERMISSIONS,
  ROLES,
  ROLE_VALUES,
  extractUserRoles,
} from '../../config/permissions.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import RoleBadge from '../../components/ui/RoleBadge.jsx';
import RoleBadges from '../../components/ui/RoleBadges.jsx';
import Button from '../../components/ui/Button.jsx';
import Table from '../../components/ui/Table.jsx';

const ROUTE_INVENTORY = [
  { path: '/', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/prayer-times', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/ramadan', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/hijri-calendar', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/qibla', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/zakat', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/tv', layout: 'TvLayout', guard: 'public (kiosk)', allowedRoles: [] },
  { path: '/announcements', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/about', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/contact', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/login', layout: 'AuthLayout', guard: 'guest', allowedRoles: [] },
  { path: '/register', layout: 'AuthLayout', guard: 'guest', allowedRoles: [] },
  { path: '/dashboard', layout: 'DashboardLayout', guard: 'auth', allowedRoles: ROLE_VALUES },
  { path: '/dashboard/admin', layout: 'DashboardLayout', guard: 'role', allowedRoles: [ROLES.ADMIN] },
  { path: '/dashboard/admin/users', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.USERS_READ, allowedRoles: [ROLES.ADMIN] },
  { path: '/dashboard/admin/users/:id', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.USERS_READ, allowedRoles: [ROLES.ADMIN] },
  { path: '/dashboard/admin/roles', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.ROLES_READ, allowedRoles: [ROLES.ADMIN] },
  { path: '/dashboard/audit-logs', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.AUDIT_LOGS_READ, allowedRoles: [ROLES.ADMIN, ROLES.AUDITOR] },
  { path: '/dashboard/settings', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.SETTINGS_MANAGE, allowedRoles: [ROLES.ADMIN] },
  { path: '/dashboard/imam', layout: 'DashboardLayout', guard: 'role', allowedRoles: [ROLES.IMAM, ROLES.ADMIN] },
  { path: '/dashboard/prayer-times', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.PRAYERS_UPDATE, allowedRoles: [ROLES.IMAM, ROLES.ADMIN] },
  { path: '/dashboard/prayer-times/settings', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.PRAYERS_CONFIGURE, allowedRoles: [ROLES.IMAM, ROLES.ADMIN] },
  { path: '/dashboard/prayer-times/overrides', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.PRAYERS_UPDATE, allowedRoles: [ROLES.IMAM, ROLES.ADMIN] },
  { path: '/dashboard/prayer-times/calendar', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.CALENDAR_CONFIRM_DATES, allowedRoles: [ROLES.IMAM, ROLES.ADMIN] },
  { path: '/dashboard/prayer-times/eid', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.SPECIAL_TIMINGS_MANAGE, allowedRoles: [ROLES.IMAM, ROLES.ADMIN] },
  { path: '/dashboard/announcements', layout: 'DashboardLayout', guard: 'permission', requiredPermission: PERMISSIONS.ANNOUNCEMENTS_CREATE, allowedRoles: [ROLES.ADMIN, ROLES.IMAM, ROLES.COMMITTEE] },
  { path: '/dashboard/member', layout: 'DashboardLayout', guard: 'role', allowedRoles: ROLE_VALUES },
  { path: '/dashboard/profile', layout: 'DashboardLayout', guard: 'auth', allowedRoles: ROLE_VALUES },
  { path: '/dev/status', layout: 'PublicLayout', guard: 'public (DEV)', allowedRoles: [] },
  { path: '/dev/auth', layout: 'PublicLayout', guard: 'public (DEV)', allowedRoles: [] },
  { path: '/dev/rbac', layout: 'PublicLayout', guard: 'public (DEV)', allowedRoles: [] },
  { path: '/dev/ui', layout: 'PublicLayout', guard: 'public (DEV)', allowedRoles: [] },
  { path: '/dev/routes', layout: 'PublicLayout', guard: 'public (DEV)', allowedRoles: [] },
];

const getExpectedBehavior = (route, user, hasPermission) => {
  if (route.guard.startsWith('public')) {
    return { label: 'Allowed', variant: 'success' };
  }
  if (route.guard === 'guest') {
    return user
      ? { label: 'Redirect', variant: 'warning' }
      : { label: 'Allowed', variant: 'success' };
  }
  if (!user) {
    return { label: 'Redirect', variant: 'warning' };
  }
  if (route.guard === 'auth') {
    return { label: 'Allowed', variant: 'success' };
  }
  if (route.guard === 'permission' && route.requiredPermission) {
    return hasPermission(route.requiredPermission)
      ? { label: 'Allowed', variant: 'success' }
      : { label: 'Forbidden', variant: 'danger' };
  }
  const userRoles = extractUserRoles(user);
  if (route.allowedRoles.some((r) => userRoles.includes(r))) {
    return { label: 'Allowed', variant: 'success' };
  }
  return { label: 'Forbidden', variant: 'danger' };
};

/**
 * Development-only Route Guard Test Sheet (/dev/routes).
 */
const RouteSheet = () => {
  useDocumentTitle('Dev Route Sheet');
  const { user, hasPermission } = useAuth();

  const columns = [
    {
      key: 'path',
      header: 'Path',
      className: 'font-mono text-xs',
    },
    {
      key: 'layout',
      header: 'Layout',
      className: 'text-xs text-ink-muted',
    },
    {
      key: 'guard',
      header: 'Guard',
      render: (row) => (
        <Badge variant="neutral" className="font-mono text-[11px]">
          {row.requiredPermission ? `${row.guard}: ${row.requiredPermission}` : row.guard}
        </Badge>
      ),
    },
    {
      key: 'allowedRoles',
      header: 'Typical Roles',
      render: (row) =>
        row.allowedRoles.length === 0 ? (
          <span className="text-xs text-ink-muted">Any</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {row.allowedRoles.slice(0, 3).map((role) => (
              <RoleBadge key={role} role={role} />
            ))}
            {row.allowedRoles.length > 3 && (
              <Badge variant="neutral">+{row.allowedRoles.length - 3}</Badge>
            )}
          </div>
        ),
    },
    {
      key: 'expected',
      header: 'Expected for session',
      render: (row) => {
        const expected = getExpectedBehavior(row, user, hasPermission);
        return <Badge variant={expected.variant}>{expected.label}</Badge>;
      },
    },
    {
      key: 'open',
      header: 'Action',
      render: (row) => (
        <Button to={row.path} variant="outline" size="sm">
          Open
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dev Route Guard Sheet"
        description="Complete route inventory and expected guard outcome for the active multi-role session (dev only)."
        actions={user ? <RoleBadges user={user} maxVisible={4} /> : <Badge>GUEST</Badge>}
      />

      <Card padding="none" className="overflow-hidden">
        <Table
          caption="Application routes and expected guard outcomes"
          columns={columns}
          data={ROUTE_INVENTORY}
          rowKey="path"
        />
      </Card>
    </div>
  );
};

export default RouteSheet;
