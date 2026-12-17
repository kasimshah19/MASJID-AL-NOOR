import { Link, Outlet, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import { getDashboardPath } from '../utils/roleRedirect.js';

/**
 * Layout for authenticated dashboard pages.
 */
const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-emerald-950 bg-emerald-900 text-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <Link to={getDashboardPath(user?.role)} className="font-bold text-base sm:text-lg">
            MASJID AL-NOOR Dashboard
          </Link>

          <nav aria-label="Dashboard" className="flex flex-wrap items-center gap-4 text-sm">
            <Link to="/" className="text-emerald-100 hover:text-white hover:underline">
              Public Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              Logout
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
};

export default DashboardLayout;
