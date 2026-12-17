/**
 * Map a user role to its corresponding dashboard route.
 */
export const getDashboardPath = (role) => {
  switch (role) {
    case 'ADMIN':
      return '/dashboard/admin';
    case 'IMAM':
      return '/dashboard/imam';
    case 'MEMBER':
    default:
      return '/dashboard/member';
  }
};
