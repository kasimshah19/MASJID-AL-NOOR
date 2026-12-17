import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import { getDashboardPath } from '../utils/roleRedirect.js';

const navLinkClass = ({ isActive }) =>
  `px-2.5 py-1.5 rounded-md transition-colors ${
    isActive
      ? 'bg-emerald-50 text-emerald-800 font-semibold'
      : 'text-slate-600 hover:text-emerald-700'
  }`;

/**
 * Layout for public-facing Masjid pages with responsive mobile menu and auth controls.
 */
const PublicLayout = () => {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  const closeMobile = () => setMobileOpen(false);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between gap-4">
          <Link
            to="/"
            onClick={closeMobile}
            className="flex items-center gap-2 font-bold text-lg text-emerald-800"
          >
            <span>MASJID AL-NOOR</span>
            <span className="font-arabic text-xl" lang="ar" dir="rtl">
              مسجد النور
            </span>
          </Link>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-primary-nav"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileOpen ? 'Close' : 'Menu'}
          </button>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-2 text-sm font-medium"
          >
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/prayer-times" className={navLinkClass}>
              Prayer Times
            </NavLink>
            <NavLink to="/announcements" className={navLinkClass}>
              Announcements
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>

            <span aria-hidden="true" className="h-5 w-px bg-slate-200 mx-1" />

            {!loading && isAuthenticated ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 px-1">
                  {user?.name}
                </span>
                <Link
                  to={getDashboardPath(user?.role)}
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Logout
                </button>
              </div>
            ) : !loading ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Register
                </Link>
              </div>
            ) : null}
          </nav>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileOpen && (
          <nav
            id="mobile-primary-nav"
            aria-label="Mobile"
            className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 text-sm font-medium"
          >
            <div className="flex flex-col gap-1">
              <NavLink to="/" end className={navLinkClass} onClick={closeMobile}>
                Home
              </NavLink>
              <NavLink to="/prayer-times" className={navLinkClass} onClick={closeMobile}>
                Prayer Times
              </NavLink>
              <NavLink to="/announcements" className={navLinkClass} onClick={closeMobile}>
                Announcements
              </NavLink>
              <NavLink to="/about" className={navLinkClass} onClick={closeMobile}>
                About
              </NavLink>
              <NavLink to="/contact" className={navLinkClass} onClick={closeMobile}>
                Contact
              </NavLink>
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2">
              {!loading && isAuthenticated ? (
                <>
                  <span className="text-xs font-semibold text-slate-700 mr-auto">
                    Signed in as {user?.name}
                  </span>
                  <Link
                    to={getDashboardPath(user?.role)}
                    onClick={closeMobile}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Logout
                  </button>
                </>
              ) : !loading ? (
                <>
                  <Link
                    to="/login"
                    onClick={closeMobile}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeMobile}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Register
                  </Link>
                </>
              ) : null}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="max-w-5xl mx-auto px-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            MASJID AL-NOOR (
            <span className="font-arabic" lang="ar" dir="rtl">
              مسجد النور
            </span>
            )
          </span>
          {import.meta.env.DEV && (
            <div className="flex items-center gap-2">
              <Link
                to="/dev/status"
                className="rounded border border-slate-300 px-2 py-0.5 font-mono text-slate-600 hover:bg-slate-100"
              >
                Dev
              </Link>
              <Link
                to="/dev/auth"
                className="rounded border border-slate-300 px-2 py-0.5 font-mono text-slate-600 hover:bg-slate-100"
              >
                Dev Auth
              </Link>
              <Link
                to="/dev/rbac"
                className="rounded border border-slate-300 px-2 py-0.5 font-mono text-slate-600 hover:bg-slate-100"
              >
                Dev RBAC
              </Link>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
