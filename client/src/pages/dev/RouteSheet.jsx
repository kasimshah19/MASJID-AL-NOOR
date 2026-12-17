import useAuth from '../../hooks/useAuth.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { ROLES, ROLE_VALUES } from '../../config/permissions.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import RoleBadge from '../../components/ui/RoleBadge.jsx';
import Button from '../../components/ui/Button.jsx';
import Table from '../../components/ui/Table.jsx';

const ROUTE_INVENTORY = [
  { path: '/', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/prayer-times', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/announcements', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/about', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/contact', layout: 'PublicLayout', guard: 'public', allowedRoles: [] },
  { path: '/login', layout: 'AuthLayout', guard: 'guest', allowedRoles: [] },
  { path: '/register', layout: 'AuthLayout', guard: 'guest', allowedRoles: [] },
  { path: '/dashboard', layout: 'DashboardLayout', guard: 'auth', allowedRoles: ROLE_VALUES },
  { path: '/dashboard/admin', layout: 'DashboardLayout', guard: 'role', allowedRoles: [ROLES.ADMIN] },
  { path: '/dashboard/admin/users', layout: 'DashboardLayout', guard: 'role', allowedRoles: [ROLES.ADMIN] },
  { path: '/dashboard/admin/users/:id', layout: 'DashboardLayout', guard: 'role', allowedRoles: [ROLES.ADMIN] },
  { path: '/dashboard/settings', layout: 'DashboardLayout', guard: 'role', allowedRoles: [ROLES.ADMIN] },
  { path: '/dashboard/imam', layout: 'DashboardLayout', guard: 'role', allowedRoles: [ROLES.IMAM, ROLES.ADMIN] },
  { path: '/dashboard/prayer-times', layout: 'DashboardLayout', guard: 'role', allowedRoles: [ROLES.IMAM, ROLES.ADMIN] },
  { path: '/dashboard/announcements', layout: 'DashboardLayout', guard: 'role', allowedRoles: [ROLES.IMAM, ROLES.ADMIN] },
  { path: '/dashboard/member', layout: 'DashboardLayout', guard: 'role', allowedRoles: ROLE_VALUES },
  { path: '/dashboard/profile', layout: 'DashboardLayout', guard: 'auth', allowedRoles: ROLE_VALUES },
  { path: '/dev/status', layout: 'PublicLayout', guard: 'public (DEV)', allowedRoles: [] },
  { path: '/dev/auth', layout: 'PublicLayout', guard: 'public (DEV)', allowedRoles: [] },
  { path: '/dev/rbac', layout: 'PublicLayout', guard: 'public (DEV)', allowedRoles: [] },
  { path: '/dev/ui', layout: 'PublicLayout', guard: 'public (DEV)', allowedRoles: [] },
  { path: '/dev/routes', layout: 'PublicLayout', guard: 'public (DEV)', allowedRoles: [] },
];

const getExpectedBehavior = (route, user) => {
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
  if (route.guard === 'auth' || route.allowedRoles.includes(user.role)) {
    return { label: 'Allowed', variant: 'success' };
  }
  return { label: 'Forbidden', variant: 'danger' };
};

/**
 * Development-only Route Guard Test Sheet (/dev/routes).
 */
const RouteSheet = () => {
  useDocumentTitle('Dev Route Sheet');
  const { user } = useAuth();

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
          {row.guard}
        </Badge>
      ),
    },
    {
      key: 'allowedRoles',
      header: 'Allowed Roles',
      render: (row) =>
        row.allowedRoles.length === 0 ? (
          <span className="text-xs text-ink-muted">Any</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {row.allowedRoles.map((role) => (
              <RoleBadge key={role} role={role} />
            ))}
          </div>
        ),
    },
    {
      key: 'expected',
      header: 'Expected for my role',
      render: (row) => {
        const expected = getExpectedBehavior(row, user);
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
        description="Complete route inventory and expected guard outcome for the active session (dev only)."
        actions={user?.role ? <RoleBadge role={user.role} /> : <Badge>GUEST</Badge>}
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
