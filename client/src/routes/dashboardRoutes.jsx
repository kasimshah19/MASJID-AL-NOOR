import { PERMISSIONS, ROLES, ROLE_VALUES } from '../config/permissions.js';
import ProtectedRoute from './ProtectedRoute.jsx';
import RoleRoute from './RoleRoute.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import DashboardIndexRedirect from './DashboardIndexRedirect.jsx';
import { lazyRoute } from './SuspenseRoute.jsx';

/**
 * Authenticated, multi-role and permission-guarded dashboard routes.
 */
export const dashboardRoutes = [
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/dashboard',
        element: <DashboardLayout />,
        children: [
          { index: true, element: <DashboardIndexRedirect /> },
          {
            element: <RoleRoute allowedRoles={[ROLES.ADMIN]} />,
            children: [
              {
                path: 'admin',
                element: lazyRoute(() =>
                  import('../pages/dashboard/admin/AdminDashboard.jsx')
                ),
              },
            ],
          },
          {
            element: <RoleRoute allowedPermissions={[PERMISSIONS.USERS_READ]} />,
            children: [
              {
                path: 'admin/users',
                element: lazyRoute(() =>
                  import('../pages/dashboard/admin/AdminUsers.jsx')
                ),
              },
              {
                path: 'admin/users/:id',
                element: lazyRoute(() =>
                  import('../pages/dashboard/admin/AdminUserDetail.jsx')
                ),
              },
            ],
          },
          {
            element: <RoleRoute allowedPermissions={[PERMISSIONS.ROLES_READ]} />,
            children: [
              {
                path: 'admin/roles',
                element: lazyRoute(() =>
                  import('../pages/dashboard/admin/AdminRoles.jsx')
                ),
              },
            ],
          },
          {
            element: (
              <RoleRoute allowedPermissions={[PERMISSIONS.AUDIT_LOGS_READ]} />
            ),
            children: [
              {
                path: 'audit-logs',
                element: lazyRoute(() =>
                  import('../pages/dashboard/AuditLogs.jsx')
                ),
              },
            ],
          },
          {
            element: <RoleRoute allowedPermissions={[PERMISSIONS.SETTINGS_MANAGE]} />,
            children: [
              {
                path: 'settings',
                element: lazyRoute(() =>
                  import('../pages/dashboard/DashboardSettings.jsx')
                ),
              },
            ],
          },
          {
            element: (
              <RoleRoute allowedPermissions={[PERMISSIONS.ANNOUNCEMENTS_CREATE]} />
            ),
            children: [
              {
                path: 'announcements',
                element: lazyRoute(() =>
                  import('../pages/dashboard/DashboardAnnouncements.jsx')
                ),
              },
              {
                path: 'announcements/new',
                element: lazyRoute(() =>
                  import('../pages/dashboard/DashboardAnnouncementForm.jsx')
                ),
              },
              {
                path: 'announcements/:id/edit',
                element: lazyRoute(() =>
                  import('../pages/dashboard/DashboardAnnouncementForm.jsx')
                ),
              },
            ],
          },
          {
            element: <RoleRoute allowedRoles={[ROLES.IMAM, ROLES.ADMIN]} />,
            children: [
              {
                path: 'imam',
                element: lazyRoute(() =>
                  import('../pages/dashboard/imam/ImamDashboard.jsx')
                ),
              },
            ],
          },
          {
            element: <RoleRoute allowedPermissions={[PERMISSIONS.PRAYERS_UPDATE]} />,
            children: [
              {
                path: 'prayer-times',
                element: lazyRoute(() =>
                  import('../pages/dashboard/DashboardPrayerTimes.jsx')
                ),
              },
              {
                path: 'prayer-times/overrides',
                element: lazyRoute(() =>
                  import('../pages/dashboard/prayer/DashboardPrayerOverrides.jsx')
                ),
              },
            ],
          },
          {
            element: <RoleRoute allowedPermissions={[PERMISSIONS.PRAYERS_CONFIGURE]} />,
            children: [
              {
                path: 'prayer-times/settings',
                element: lazyRoute(() =>
                  import('../pages/dashboard/prayer/DashboardPrayerSettings.jsx')
                ),
              },
            ],
          },
          {
            element: (
              <RoleRoute allowedPermissions={[PERMISSIONS.CALENDAR_CONFIRM_DATES]} />
            ),
            children: [
              {
                path: 'prayer-times/calendar',
                element: lazyRoute(() =>
                  import('../pages/dashboard/prayer/DashboardPrayerCalendar.jsx')
                ),
              },
            ],
          },
          {
            element: (
              <RoleRoute allowedPermissions={[PERMISSIONS.SPECIAL_TIMINGS_MANAGE]} />
            ),
            children: [
              {
                path: 'prayer-times/eid',
                element: lazyRoute(() =>
                  import('../pages/dashboard/prayer/DashboardSpecialTimings.jsx')
                ),
              },
            ],
          },
          {
            element: <RoleRoute allowedRoles={ROLE_VALUES} />,
            children: [
              {
                path: 'member',
                element: lazyRoute(() =>
                  import('../pages/dashboard/member/MemberDashboard.jsx')
                ),
              },
              {
                path: 'profile',
                element: lazyRoute(() =>
                  import('../pages/dashboard/Profile.jsx')
                ),
              },
            ],
          },
        ],
      },
    ],
  },
];
