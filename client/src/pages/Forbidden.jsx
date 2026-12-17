import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import { getDashboardPath } from '../utils/roleRedirect.js';
import Card from '../components/ui/Card.jsx';

/**
 * 403 Forbidden page rendered when an authenticated user lacks role permissions.
 */
const Forbidden = () => {
  const { user } = useAuth();
  const dashboardPath = getDashboardPath(user?.role);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <Card className="max-w-md w-full text-center space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-rose-700">
            403 Forbidden
          </p>
          <h1 className="text-2xl font-bold text-slate-900">Access denied</h1>
          <p className="text-sm text-slate-600">
            You do not have permission to view this page.
          </p>
          {user?.role && (
            <p className="text-xs text-slate-500">
              Current role:{' '}
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-800">
                {user.role}
              </span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          <Link
            to={dashboardPath}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Go to my dashboard
          </Link>
          <Link
            to="/"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Home
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default Forbidden;
