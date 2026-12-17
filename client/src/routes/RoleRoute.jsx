import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import Spinner from '../components/ui/Spinner.jsx';
import Forbidden from '../pages/Forbidden.jsx';

/**
 * Enforces role access inside ProtectedRoute.
 * Renders the Forbidden (403) page rather than silently redirecting.
 * Note: Server middleware remains the real security boundary.
 */
const RoleRoute = ({ allowedRoles = [] }) => {
  const { user, loading, hasRole } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Spinner label="Checking permissions..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!hasRole(...allowedRoles)) {
    return <Forbidden />;
  }

  return <Outlet />;
};

export default RoleRoute;
