import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import Spinner from '../components/ui/Spinner.jsx';
import { getDashboardPath } from '../utils/roleRedirect.js';

/**
 * Prevents already authenticated users from viewing guest-only pages (/login, /register).
 */
const GuestRoute = () => {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <Spinner label="Checking session..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={getDashboardPath(user?.role)} replace />;
  }

  return <Outlet />;
};

export default GuestRoute;
