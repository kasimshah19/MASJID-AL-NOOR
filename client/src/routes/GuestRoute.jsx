import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import Spinner from '../components/ui/Spinner.jsx';
import { getDashboardPath } from '../utils/roleRedirect.js';

/**
 * Prevents already authenticated users from viewing guest-only pages (/login, /register).
 * Route guards are UX convenience only — the server is always the real authority.
 */
const GuestRoute = ({ children }) => {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Spinner label="Checking session..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={getDashboardPath(user?.role)} replace />;
  }

  return children || <Outlet />;
};

export default GuestRoute;
