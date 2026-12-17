import useAuth from '../../hooks/useAuth.js';

/**
 * Conditionally renders UI based on user permissions and/or roles.
 * Guards are UX convenience only — the server is always the real authority.
 */
const Can = ({
  permission,
  permissions = [],
  role,
  roles = [],
  fallback = null,
  children,
}) => {
  const { hasPermission, hasRole } = useAuth();

  const requiredPermissions = [
    ...(permission ? [permission] : []),
    ...permissions,
  ];
  const requiredRoles = [...(role ? [role] : []), ...roles];

  const permOk =
    requiredPermissions.length === 0 ||
    requiredPermissions.every((perm) => hasPermission(perm));
  const roleOk =
    requiredRoles.length === 0 || hasRole(...requiredRoles);

  return permOk && roleOk ? children : fallback;
};

export default Can;
