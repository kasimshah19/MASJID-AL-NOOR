import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ChevronRight, LogOut, Menu, User, X } from 'lucide-react';
import useAuth from '../hooks/useAuth.js';
import { getVisibleNavItems } from '../config/navigation.js';
import { getDashboardPath } from '../utils/roleRedirect.js';
import Button from '../components/ui/Button.jsx';
import RoleBadges from '../components/ui/RoleBadges.jsx';

const sidebarLinkClass = ({ isActive }) =>
  `flex items-center gap-2.5 min-h-[44px] rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-primary-50 text-primary-800 font-semibold'
      : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
  }`;

const SEGMENT_LABELS = {
  dashboard: 'Dashboard',
  admin: 'Admin',
  imam: 'Imam',
  member: 'Member',
  users: 'Users',
  roles: 'Roles',
  'audit-logs': 'Audit Log',
  'prayer-times': 'Prayer Times',
  announcements: 'Announcements',
  settings: 'Masjid Settings',
  profile: 'Profile',
};

/**
 * Config-driven DashboardLayout with collapsible mobile drawer, breadcrumbs, RoleBadge,
 * and forced temporary-password isolation mode.
 */
const DashboardLayout = () => {
  const { user, mustChangePassword, hasPermission, hasRole, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Prevent search engines from indexing any authenticated dashboard route
  useEffect(() => {
    let meta = document.head.querySelector('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', 'noindex, nofollow');
    return () => {
      document.head.querySelector('meta[name="robots"]')?.remove();
    };
  }, []);
  const toggleBtnRef = useRef(null);
  const wasOpenRef = useRef(false);
  const location = useLocation();

  const overviewPath = getDashboardPath(user);
  const navItems = mustChangePassword
    ? []
    : getVisibleNavItems({ user, hasPermission, hasRole });

  useEffect(() => {
    if (!sidebarOpen) {
      if (wasOpenRef.current) {
        toggleBtnRef.current?.focus();
      }
      wasOpenRef.current = false;
      return undefined;
    }

    wasOpenRef.current = true;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  const closeSidebar = () => setSidebarOpen(false);

  // Isolate user strictly on /dashboard/profile?force=1 while mustChangePassword is active
  if (mustChangePassword && location.pathname !== '/dashboard/profile') {
    return <Navigate to="/dashboard/profile?force=1" replace />;
  }

  const segments = location.pathname.split('/').filter(Boolean);
  const breadcrumbs = segments.map((seg, idx) => ({
    label: SEGMENT_LABELS[seg] || seg,
    path: `/${segments.slice(0, idx + 1).join('/')}`,
    isLast: idx === segments.length - 1,
  }));

  const renderSidebarLinks = () => (
    <nav aria-label="Dashboard navigation" className="space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.key}
            to={item.to}
            end={Boolean(item.end)}
            className={sidebarLinkClass}
            onClick={closeSidebar}
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      <header className="sticky top-0 z-40 border-b border-primary-950 bg-primary-900 text-white">
        <div className="max-w-6xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {!mustChangePassword && (
              <button
                ref={toggleBtnRef}
                type="button"
                aria-expanded={sidebarOpen}
                aria-controls="dashboard-mobile-sidebar"
                aria-label={sidebarOpen ? 'Close menu' : 'Open menu'}
                onClick={() => setSidebarOpen((prev) => !prev)}
                className="md:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg border border-primary-700 px-2.5 text-white hover:bg-primary-800 cursor-pointer"
              >
                {sidebarOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            )}
            <Link
              to={mustChangePassword ? '/dashboard/profile?force=1' : overviewPath}
              className="font-bold text-base sm:text-lg"
            >
              MASJID AL-NOOR Dashboard
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            {mustChangePassword ? (
              <span className="hidden sm:inline text-primary-100 font-medium">
                {user?.name}
              </span>
            ) : (
              <Link
                to="/dashboard/profile"
                className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg px-2 py-1 text-primary-100 font-medium hover:bg-primary-800 hover:text-white"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{user?.name}</span>
              </Link>
            )}
            <RoleBadges user={user} maxVisible={2} />
            {!mustChangePassword && (
              <Link
                to="/"
                className="text-xs font-medium text-primary-100 hover:text-white hover:underline"
              >
                Public Site
              </Link>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              className="text-white hover:bg-primary-800 hover:text-white border border-primary-700"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      {!mustChangePassword && sidebarOpen && (
        <div
          id="dashboard-mobile-sidebar"
          className="md:hidden border-b border-border bg-surface-card px-4 py-3"
        >
          {renderSidebarLinks()}
        </div>
      )}

      <div className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 flex gap-6">
        {!mustChangePassword && (
          <aside className="hidden md:block w-56 shrink-0">
            <div className="rounded-2xl border border-border bg-surface-card p-3 shadow-sm">
              {renderSidebarLinks()}
            </div>
          </aside>
        )}

        <main className="flex-1 min-w-0 space-y-5">
          {!mustChangePassword && breadcrumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
              {breadcrumbs.map((crumb, idx) => (
                <Fragment key={crumb.path}>
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
                  {crumb.isLast ? (
                    <span className="font-semibold text-ink">{crumb.label}</span>
                  ) : (
                    <Link to={crumb.path} className="hover:text-primary-700 hover:underline">
                      {crumb.label}
                    </Link>
                  )}
                </Fragment>
              ))}
            </nav>
          )}

          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
