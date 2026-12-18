import { ROLES, extractUserRoles } from '../config/permissions.js';

/**
 * Map a user object, role array, or single role string to its highest-priority dashboard route.
 * Priority: ADMIN -> /dashboard/admin, IMAM -> /dashboard/imam, all other roles -> /dashboard/member.
 * Note: Skeleton roles (COMMITTEE, TREASURER, AUDITOR, TEACHER, VOLUNTEER, PARENT) use
 * the Member dashboard overview until their dedicated phase modules are added.
 */
export const getDashboardPath = (userOrRoles) => {
  const roles = extractUserRoles(userOrRoles);

  if (roles.includes(ROLES.ADMIN)) {
    return '/dashboard/admin';
  }

  if (roles.includes(ROLES.IMAM)) {
    return '/dashboard/imam';
  }

  return '/dashboard/member';
};
