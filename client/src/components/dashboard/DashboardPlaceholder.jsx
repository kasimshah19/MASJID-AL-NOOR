import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth.js';
import Card from '../ui/Card.jsx';

/**
 * Shared placeholder dashboard view for Phase 2 authentication verification.
 */
const DashboardPlaceholder = ({ title }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {title}
          </p>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome, {user?.name || 'User'}
          </h1>
          <p className="text-sm text-slate-600">{user?.email}</p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            {user?.role}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Logout
          </button>
        </div>
      </div>
    </Card>
  );
};

export default DashboardPlaceholder;
