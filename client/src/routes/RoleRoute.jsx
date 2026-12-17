import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import Spinner from '../components/ui/Spinner.jsx';
import Forbidden from '../pages/Forbidden.jsx';

/**
 * Enforces role and/or permission checks inside ProtectedRoute.
 * Renders the Forbidden (403) page in place rather than silently redirecting.
 * Route guards are UX convenience only — the server is always the real authority.
 */
const RoleRoute = ({
  allowedRoles = [],
  allowedPermissions = [],
  children,
}) => {
  const { user, loading, hasRole, hasPermission } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Spinner label="Checking permissions..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const roleAllowed =
    allowedRoles.length === 0 || hasRole(...allowedRoles);
  const permissionsAllowed =
    allowedPermissions.length === 0 ||
    allowedPermissions.every((perm) => hasPermission(perm));

  if (!roleAllowed || !permissionsAllowed) {
    return <Forbidden />;
  }

  return children || <Outlet />;
};

export default RoleRoute;
