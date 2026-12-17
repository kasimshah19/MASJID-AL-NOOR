import {
  Clock,
  LayoutDashboard,
  Megaphone,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { PERMISSIONS, ROLE_VALUES } from './permissions.js';
import { getDashboardPath } from '../utils/roleRedirect.js';

/**
 * Config-driven dashboard sidebar navigation.
 * Adding a new module requires adding one entry here.
 * Guards here are UI convenience only — the server enforces real permissions.
 */
export const DASHBOARD_NAVIGATION = Object.freeze([
  {
    key: 'overview',
    label: 'Overview',
    path: null,
    resolvePath: (user) => getDashboardPath(user?.role),
    icon: LayoutDashboard,
    requiredRoles: ROLE_VALUES,
    end: true,
  },
  {
    key: 'prayer-times',
    label: 'Prayer Times',
    path: '/dashboard/prayer-times',
    icon: Clock,
    requiredPermission: PERMISSIONS.PRAYER_UPDATE,
  },
  {
    key: 'announcements',
    label: 'Announcements',
    path: '/dashboard/announcements',
    icon: Megaphone,
    requiredPermission: PERMISSIONS.ANNOUNCEMENT_CREATE,
  },
  {
    key: 'users',
    label: 'Users',
    path: '/dashboard/admin/users',
    icon: Users,
    requiredPermission: PERMISSIONS.USERS_VIEW,
  },
  {
    key: 'settings',
    label: 'Masjid Settings',
    path: '/dashboard/settings',
    icon: Settings,
    requiredPermission: PERMISSIONS.SETTINGS_MANAGE,
  },
  {
    key: 'profile',
    label: 'Profile',
    path: '/dashboard/profile',
    icon: User,
    requiredRoles: ROLE_VALUES,
  },
]);

/**
 * Filter sidebar items for the current authenticated user.
 */
export const getVisibleNavItems = ({ user, hasPermission, hasRole }) => {
  if (!user) return [];

  return DASHBOARD_NAVIGATION.filter((item) => {
    const permOk =
      !item.requiredPermission || hasPermission(item.requiredPermission);
    const roleOk =
      !item.requiredRoles || hasRole(...item.requiredRoles);
    return permOk && roleOk;
  }).map((item) => ({
    ...item,
    to: item.resolvePath ? item.resolvePath(user) : item.path,
  }));
};
