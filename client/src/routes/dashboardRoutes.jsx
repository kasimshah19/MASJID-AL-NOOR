import { PERMISSIONS, ROLES, ROLE_VALUES } from '../config/permissions.js';
import ProtectedRoute from './ProtectedRoute.jsx';
import RoleRoute from './RoleRoute.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import DashboardIndexRedirect from './DashboardIndexRedirect.jsx';
import { lazyRoute } from './SuspenseRoute.jsx';

/**
 * Authenticated, role-guarded dashboard routes.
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
              <RoleRoute allowedPermissions={[PERMISSIONS.ANNOUNCEMENT_CREATE]} />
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
            element: <RoleRoute allowedPermissions={[PERMISSIONS.PRAYER_UPDATE]} />,
            children: [
              {
                path: 'prayer-times',
                element: lazyRoute(() =>
                  import('../pages/dashboard/DashboardPrayerTimes.jsx')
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
