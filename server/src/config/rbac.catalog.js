import { ROLES } from './constants.js';
import { PERMISSIONS, PERMISSION_VALUES } from './permissions.js';

/**
 * Code-defined catalog of system roles synced into MongoDB via `rbac:sync` and migrations.
 * Priority is ascending (lower number = higher privilege for primary role & default dashboard).
 */

const MEMBER_PERMISSIONS = Object.freeze([
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.PROFILE_UPDATE_OWN,
  PERMISSIONS.PRAYERS_READ,
]);

export const SYSTEM_ROLE_CATALOG = Object.freeze([
  Object.freeze({
    key: ROLES.ADMIN,
    name: 'Administrator',
    description: 'Full administrative control over Masjid Al-Noor settings, users, roles, and moderation.',
    priority: 10,
    isSystem: true,
    permissions: PERMISSION_VALUES,
  }),
  Object.freeze({
    key: ROLES.IMAM,
    name: 'Imam',
    description: 'Manages daily prayer timings and publishes or updates own community announcements.',
    priority: 20,
    isSystem: true,
    permissions: Object.freeze([
      ...MEMBER_PERMISSIONS,
      PERMISSIONS.PRAYERS_UPDATE,
      PERMISSIONS.PRAYERS_CONFIGURE,
      PERMISSIONS.PRAYERS_VERIFY,
      PERMISSIONS.CALENDAR_CONFIRM_DATES,
      PERMISSIONS.SPECIAL_TIMINGS_MANAGE,
      PERMISSIONS.ANNOUNCEMENTS_CREATE,
      PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN,
    ]),
  }),
  Object.freeze({
    key: ROLES.COMMITTEE,
    name: 'Committee Member',
    description: 'Masjid committee member able to publish and update own community announcements.',
    priority: 30,
    isSystem: true,
    // Skeleton role: later phases extend committee governance permissions.
    permissions: Object.freeze([
      ...MEMBER_PERMISSIONS,
      PERMISSIONS.ANNOUNCEMENTS_CREATE,
      PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN,
    ]),
  }),
  Object.freeze({
    key: ROLES.TREASURER,
    name: 'Treasurer',
    description: 'Financial oversight role (finance and donation permissions added in later phases).',
    priority: 40,
    isSystem: true,
    // Skeleton role: later phases add finance.* permissions.
    permissions: MEMBER_PERMISSIONS,
  }),
  Object.freeze({
    key: ROLES.AUDITOR,
    name: 'Auditor',
    description: 'Read-only oversight with full visibility into immutable system audit logs.',
    priority: 50,
    isSystem: true,
    permissions: Object.freeze([...MEMBER_PERMISSIONS, PERMISSIONS.AUDIT_LOGS_READ]),
  }),
  Object.freeze({
    key: ROLES.TEACHER,
    name: 'Teacher',
    description: 'Madrasa educator role (student and attendance permissions added in later phases).',
    priority: 60,
    isSystem: true,
    // Skeleton role: later phases add students.* / madrasa.* permissions.
    permissions: MEMBER_PERMISSIONS,
  }),
  Object.freeze({
    key: ROLES.VOLUNTEER,
    name: 'Volunteer',
    description: 'Community volunteer coordinator role (event/task permissions added in later phases).',
    priority: 70,
    isSystem: true,
    // Skeleton role: later phases add volunteer/event permissions.
    permissions: MEMBER_PERMISSIONS,
  }),
  Object.freeze({
    key: ROLES.PARENT,
    name: 'Parent',
    description: 'Madrasa parent/guardian role (ward portal permissions added in later phases).',
    priority: 80,
    isSystem: true,
    // Skeleton role: later phases add parent-portal / students.read_own permissions.
    permissions: MEMBER_PERMISSIONS,
  }),
  Object.freeze({
    key: ROLES.MEMBER,
    name: 'Member',
    description: 'Base community member role permanently assigned to every user account.',
    priority: 100,
    isSystem: true,
    permissions: MEMBER_PERMISSIONS,
  }),
]);

export const SYSTEM_ROLE_MAP = Object.freeze(
  new Map(
    SYSTEM_ROLE_CATALOG.map((role) => [
      role.key,
      {
        ...role,
        permissions: new Set(role.permissions),
      },
    ])
  )
);

export const SYSTEM_ROLE_PRIORITIES = Object.freeze(
  Object.fromEntries(SYSTEM_ROLE_CATALOG.map((role) => [role.key, role.priority]))
);
