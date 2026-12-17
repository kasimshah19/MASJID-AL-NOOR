import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import useAuth from '../hooks/useAuth.js';
import useFetch from '../hooks/useFetch.js';
import { getSettings } from '../api/settings.api.js';
import { getDashboardPath } from '../utils/roleRedirect.js';
import Button from '../components/ui/Button.jsx';

const navLinkClass = ({ isActive }) =>
  `inline-flex items-center min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
    isActive
      ? 'bg-primary-50 text-primary-800 font-semibold'
      : 'text-ink-muted hover:text-primary-700 hover:bg-surface-muted'
  }`;

const DEV_LINKS = [
  { to: '/dev/status', label: 'Dev Status' },
  { to: '/dev/auth', label: 'Dev Auth' },
  { to: '/dev/rbac', label: 'Dev RBAC' },
  { to: '/dev/ui', label: 'Dev UI' },
  { to: '/dev/routes', label: 'Dev Routes' },
];

/**
 * Public-facing layout with skip link, sticky header, accessible mobile drawer,
 * auth-aware controls, and settings-backed footer.
 */
const PublicLayout = () => {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const toggleBtnRef = useRef(null);
  const wasOpenRef = useRef(false);

  const fetchFooterSettings = useCallback(({ signal }) => getSettings({ signal }), []);
  const { data: settings } = useFetch(fetchFooterSettings, []);

  useEffect(() => {
    if (!mobileOpen) {
      if (wasOpenRef.current) {
        toggleBtnRef.current?.focus();
      }
      wasOpenRef.current = false;
      return undefined;
    }

    wasOpenRef.current = true;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const closeMobile = () => setMobileOpen(false);

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-surface-card/95 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
          <Link
            to="/"
            onClick={closeMobile}
            className="flex items-center gap-2.5 min-h-[44px] font-bold text-base sm:text-lg text-primary-800"
          >
            <span>MASJID AL-NOOR</span>
            <span className="font-arabic text-xl" lang="ar" dir="rtl">
              مسجد النور
            </span>
          </Link>

          <button
            ref={toggleBtnRef}
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-primary-nav"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg border border-border-strong px-2.5 text-ink hover:bg-surface-muted cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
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

            <span aria-hidden="true" className="h-5 w-px bg-border mx-2" />

            {!loading && isAuthenticated ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-ink px-1">
                  {user?.name}
                </span>
                <Button to={getDashboardPath(user?.role)} size="sm">
                  Dashboard
                </Button>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  Logout
                </Button>
              </div>
            ) : !loading ? (
              <div className="flex items-center gap-2">
                <Button to="/login" variant="outline" size="sm">
                  Login
                </Button>
                <Button to="/register" size="sm">
                  Register
                </Button>
              </div>
            ) : null}
          </nav>
        </div>

        {mobileOpen && (
          <nav
            id="mobile-primary-nav"
            aria-label="Mobile"
            className="md:hidden border-t border-border bg-surface-card px-4 py-4 space-y-3"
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

            <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2">
              {!loading && isAuthenticated ? (
                <>
                  <span className="text-xs font-semibold text-ink mr-auto">
                    Signed in as {user?.name}
                  </span>
                  <Button
                    to={getDashboardPath(user?.role)}
                    size="sm"
                    onClick={closeMobile}
                  >
                    Dashboard
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleLogout}>
                    Logout
                  </Button>
                </>
              ) : !loading ? (
                <>
                  <Button to="/login" variant="outline" size="sm" onClick={closeMobile}>
                    Login
                  </Button>
                  <Button to="/register" size="sm" onClick={closeMobile}>
                    Register
                  </Button>
                </>
              ) : null}
            </div>
          </nav>
        )}
      </header>

      <main id="main" tabIndex={-1} className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface-card py-5">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-ink-muted">
          <div className="space-y-1">
            <p className="font-semibold text-ink">
              MASJID AL-NOOR (
              <span className="font-arabic" lang="ar" dir="rtl">
                مسجد النور
              </span>
              )
            </p>
            <p>
              {settings?.address && settings?.phone
                ? `${settings.address} • ${settings.phone}`
                : 'Daily Prayer Times & Community Information Portal'}
            </p>
          </div>

          {import.meta.env.DEV && (
            <div className="flex flex-wrap items-center gap-1.5">
              {DEV_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="inline-flex items-center min-h-[32px] rounded border border-border-strong px-2 py-0.5 font-mono text-[11px] text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
