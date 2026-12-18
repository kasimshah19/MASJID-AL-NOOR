import useAuth from '../../hooks/useAuth.js';

/**
 * Conditionally renders UI based on user permissions (`any` or `all`) and/or roles (`any`).
 * Guards are UX convenience only — the server is always the real authority.
 */
const Can = ({
  permission,
  permissions = [],
  anyPermissions = [],
  permissionMode = 'all',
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

  let permOk = true;
  if (anyPermissions.length > 0) {
    permOk = anyPermissions.some((perm) => hasPermission(perm));
  } else if (requiredPermissions.length > 0) {
    permOk =
      permissionMode === 'any'
        ? requiredPermissions.some((perm) => hasPermission(perm))
        : requiredPermissions.every((perm) => hasPermission(perm));
  }

  const roleOk =
    requiredRoles.length === 0 || hasRole(...requiredRoles);

  return permOk && roleOk ? children : fallback;
};

export default Can;
