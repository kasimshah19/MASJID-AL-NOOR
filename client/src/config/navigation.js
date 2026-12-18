import {
  Clock,
  FileSearch,
  LayoutDashboard,
  Megaphone,
  Settings,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { PERMISSIONS, ROLE_VALUES } from './permissions.js';
import { getDashboardPath } from '../utils/roleRedirect.js';

/**
 * Config-driven dashboard sidebar navigation.
 * Guards here are UI convenience only — the server enforces real permissions.
 */
export const DASHBOARD_NAVIGATION = Object.freeze([
  {
    key: 'overview',
    label: 'Overview',
    path: null,
    resolvePath: (user) => getDashboardPath(user),
    icon: LayoutDashboard,
    requiredRoles: ROLE_VALUES,
    end: true,
  },
  {
    key: 'prayer-times',
    label: 'Prayer Times',
    path: '/dashboard/prayer-times',
    icon: Clock,
    requiredAnyPermissions: [
      PERMISSIONS.PRAYERS_UPDATE,
      PERMISSIONS.PRAYERS_CONFIGURE,
      PERMISSIONS.CALENDAR_CONFIRM_DATES,
      PERMISSIONS.SPECIAL_TIMINGS_MANAGE,
    ],
  },
  {
    key: 'announcements',
    label: 'Announcements',
    path: '/dashboard/announcements',
    icon: Megaphone,
    requiredPermission: PERMISSIONS.ANNOUNCEMENTS_CREATE,
  },
  {
    key: 'users',
    label: 'Users',
    path: '/dashboard/admin/users',
    icon: Users,
    requiredPermission: PERMISSIONS.USERS_READ,
  },
  {
    key: 'roles',
    label: 'Roles',
    path: '/dashboard/admin/roles',
    icon: ShieldCheck,
    requiredPermission: PERMISSIONS.ROLES_READ,
  },
  {
    key: 'audit-logs',
    label: 'Audit Log',
    path: '/dashboard/audit-logs',
    icon: FileSearch,
    requiredPermission: PERMISSIONS.AUDIT_LOGS_READ,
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
    const anyPermOk =
      !item.requiredAnyPermissions ||
      item.requiredAnyPermissions.some((perm) => hasPermission(perm));
    const roleOk =
      !item.requiredRoles || hasRole(...item.requiredRoles);
    return permOk && anyPermOk && roleOk;
  }).map((item) => ({
    ...item,
    to: item.resolvePath ? item.resolvePath(user) : item.path,
  }));
};
