import { ROLES } from '../config/permissions.js';

/**
 * Map a user role to its corresponding dashboard route.
 * Unknown or missing roles safely fall back to the Member dashboard.
 */
export const getDashboardPath = (role) => {
  switch (role) {
    case ROLES.ADMIN:
      return '/dashboard/admin';
    case ROLES.IMAM:
      return '/dashboard/imam';
    case ROLES.MEMBER:
    default:
      return '/dashboard/member';
  }
};
