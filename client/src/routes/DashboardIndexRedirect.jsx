import { Navigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import { getDashboardPath } from '../utils/roleRedirect.js';

/**
 * Index redirect for /dashboard to the active user's highest-priority role dashboard.
 */
const DashboardIndexRedirect = () => {
  const { user } = useAuth();
  return <Navigate to={getDashboardPath(user)} replace />;
};

export default DashboardIndexRedirect;
