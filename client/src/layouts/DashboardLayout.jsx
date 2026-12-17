import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import { PERMISSIONS } from '../config/permissions.js';
import { getDashboardPath } from '../utils/roleRedirect.js';
import Can from '../components/auth/Can.jsx';

const sidebarLinkClass = ({ isActive }) =>
  `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-emerald-50 text-emerald-800 font-semibold'
      : 'text-slate-700 hover:bg-slate-100'
  }`;

/**
 * Permission-aware dashboard layout with collapsible mobile sidebar drawer.
 */
const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const overviewPath = getDashboardPath(user?.role);

  const closeSidebar = () => setSidebarOpen(false);

  const renderSidebarLinks = () => (
    <nav aria-label="Dashboard navigation" className="space-y-1">
      <NavLink to={overviewPath} end className={sidebarLinkClass} onClick={closeSidebar}>
        Overview
      </NavLink>

      <Can permission={PERMISSIONS.PRAYER_UPDATE}>
        <NavLink
          to="/dashboard/prayer-times"
          className={sidebarLinkClass}
          onClick={closeSidebar}
        >
          Prayer Times
        </NavLink>
      </Can>

      <Can permission={PERMISSIONS.ANNOUNCEMENT_CREATE}>
        <NavLink
          to="/dashboard/announcements"
          className={sidebarLinkClass}
          onClick={closeSidebar}
        >
          Announcements
        </NavLink>
      </Can>

      <Can permission={PERMISSIONS.USERS_VIEW}>
        <NavLink
          to="/dashboard/admin/users"
          className={sidebarLinkClass}
          onClick={closeSidebar}
        >
          Users
        </NavLink>
      </Can>

      <Can permission={PERMISSIONS.SETTINGS_MANAGE}>
        <NavLink
          to="/dashboard/settings"
          className={sidebarLinkClass}
          onClick={closeSidebar}
        >
          Masjid Settings
        </NavLink>
      </Can>
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-emerald-950 bg-emerald-900 text-white">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-expanded={sidebarOpen}
              aria-controls="dashboard-mobile-sidebar"
              aria-label={sidebarOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="md:hidden rounded-lg border border-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
            >
              {sidebarOpen ? 'Close' : 'Menu'}
            </button>
            <Link to={overviewPath} className="font-bold text-base sm:text-lg">
              MASJID AL-NOOR Dashboard
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="hidden sm:inline text-emerald-100 font-medium">
              {user?.name}
            </span>
            {user?.role && (
              <span className="rounded-full bg-emerald-800 border border-emerald-700 px-2.5 py-0.5 text-xs font-bold text-emerald-100">
                {user.role}
              </span>
            )}
            <Link to="/" className="text-xs text-emerald-100 hover:text-white hover:underline">
              Public Site
            </Link>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {sidebarOpen && (
        <div
          id="dashboard-mobile-sidebar"
          className="md:hidden border-b border-slate-200 bg-white px-4 py-3"
        >
          {renderSidebarLinks()}
        </div>
      )}

      <div className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 flex gap-6">
        <aside className="hidden md:block w-56 shrink-0">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            {renderSidebarLinks()}
          </div>
        </aside>

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
