import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, X } from 'lucide-react';
import useAuth from '../hooks/useAuth.js';
import useFetch from '../hooks/useFetch.js';
import { getSettings } from '../api/settings.api.js';
import { getPrayerTimes } from '../api/prayerTimes.api.js';
import { DAILY_PRAYER_ORDER, PRAYERS } from '../config/permissions.js';
import { getDashboardPath } from '../utils/roleRedirect.js';
import { getPrayerLabel } from '../utils/prayerLabels.js';
import { formatTime12h } from '../utils/formatTime.js';
import Button from '../components/ui/Button.jsx';
import PatternBackground from '../components/public/PatternBackground.jsx';
import SocialLinks from '../components/public/SocialLinks.jsx';

const CURRENT_YEAR = new Date().getFullYear();

const DEV_LINKS = import.meta.env.DEV
  ? [
      { to: '/dev/status', label: 'Dev Status' },
      { to: '/dev/auth', label: 'Dev Auth' },
      { to: '/dev/rbac', label: 'Dev RBAC' },
      { to: '/dev/ui', label: 'Dev UI' },
      { to: '/dev/routes', label: 'Dev Routes' },
    ]
  : [];

const PUBLIC_NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/prayer-times', label: 'Prayer Times' },
  { to: '/announcements', label: 'Announcements' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

const ISLAMIC_TOOL_ITEMS = [
  { to: '/ramadan', label: 'Ramadan Timetable' },
  { to: '/hijri-calendar', label: 'Hijri Calendar' },
  { to: '/qibla', label: 'Qibla Finder' },
  { to: '/zakat', label: 'Zakat Calculator' },
];

const MasjidLogoMark = ({ className = '' }) => (
  <svg
    viewBox="0 0 36 36"
    className={`h-8 w-8 shrink-0 ${className}`}
    fill="none"
    aria-hidden="true"
  >
    <rect
      x="1.5"
      y="1.5"
      width="33"
      height="33"
      rx="10"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth="1.4"
    />
    <path
      d="M21 9.5a8.5 8.5 0 1 0 7.1 13.1A7.4 7.4 0 0 1 21 9.5Z"
      fill="#d97706"
    />
    <path
      d="M25.5 11l.7 1.8 1.9.2-1.4 1.2.4 1.9-1.6-1-1.6 1 .4-1.9-1.4-1.2 1.9-.2.7-1.8Z"
      fill="#fde68a"
    />
  </svg>
);

/**
 * Public-facing layout featuring transparent-to-solid header on Home, accessible
 * slide-in mobile navigation drawer with Escape + focus trap + scroll lock,
 * and rich emerald geometric footer with live prayer jamaat times.
 */
const PublicLayout = () => {
  const { pathname } = useLocation();
  const isHeroPage = pathname === '/';
  const { user, isAuthenticated, loading, logout } = useAuth();

  const [scrolled, setScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > 24 : false
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);

  const toggleBtnRef = useRef(null);
  const drawerRef = useRef(null);
  const toolsRef = useRef(null);
  const wasOpenRef = useRef(false);

  const fetchSettings = useCallback(({ signal }) => getSettings({ signal }), []);
  const fetchPrayers = useCallback(({ signal }) => getPrayerTimes({ signal }), []);

  const {
    data: settings,
    loading: settingsLoading,
    error: settingsError,
    refetch: refetchSettings,
  } = useFetch(fetchSettings, []);
  const {
    data: prayerData,
    loading: prayerLoading,
    error: prayerError,
    refetch: refetchPrayers,
  } = useFetch(fetchPrayers, []);

  const publicContext = useMemo(
    () => ({
      settings,
      settingsLoading,
      settingsError,
      refetchSettings,
      prayerData,
      prayerLoading,
      prayerError,
      refetchPrayers,
    }),
    [
      settings,
      settingsLoading,
      settingsError,
      refetchSettings,
      prayerData,
      prayerLoading,
      prayerError,
      refetchPrayers,
    ]
  );

  // Track scroll position for hero transparent-to-solid header transition
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll, trap Tab focus, and handle Escape while mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) {
      document.body.style.overflow = '';
      if (wasOpenRef.current) {
        toggleBtnRef.current?.focus();
      }
      wasOpenRef.current = false;
      return undefined;
    }

    wasOpenRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const drawer = drawerRef.current;
    const firstFocusable = drawer?.querySelector(
      'a[href], button:not([disabled])'
    );
    firstFocusable?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        return;
      }

      if (event.key === 'Tab' && drawer) {
        const focusables = drawer.querySelectorAll(
          'a[href], button:not([disabled])'
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!toolsOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (toolsRef.current && !toolsRef.current.contains(event.target)) {
        setToolsOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') {
        setToolsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [toolsOpen]);

  const closeMobile = () => setMobileOpen(false);

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
  };

  const isTransparentOverHero = isHeroPage && !scrolled && !mobileOpen;

  const desktopNavLinkClass = ({ isActive }) => {
    if (isTransparentOverHero) {
      return `inline-flex items-center min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        isActive
          ? 'bg-white/15 text-white font-semibold'
          : 'text-white/90 hover:text-white hover:bg-white/10'
      }`;
    }

    return `inline-flex items-center min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-primary-50 text-primary-800 font-semibold'
        : 'text-ink-muted hover:text-primary-800 hover:bg-surface-muted'
    }`;
  };

  const mobileNavLinkClass = ({ isActive }) =>
    `flex items-center min-h-[48px] px-4 rounded-xl text-base font-medium transition-colors ${
      isActive
        ? 'bg-primary-50 text-primary-900 font-semibold'
        : 'text-ink hover:bg-surface-muted'
    }`;

  // Prepare 5 daily prayers (Jumu'ah replaces Zuhr on Fridays) for the footer mini timetable
  const prayers = prayerData?.prayers || [];
  const isFriday = Boolean(prayerData?.isFriday);
  const byName = new Map(prayers.map((p) => [p.name, p]));
  const footerPrayers = DAILY_PRAYER_ORDER.map((name) => {
    if (isFriday && name === PRAYERS.ZUHR && byName.has(PRAYERS.JUMMAH)) {
      return byName.get(PRAYERS.JUMMAH);
    }
    return byName.get(name);
  }).filter(Boolean);

  const masjidName = settings?.name || 'MASJID AL-NOOR';
  const masjidArabic = settings?.arabicName || 'مسجد النور';

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header
        data-solid={String(!isTransparentOverHero)}
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 pt-[env(safe-area-inset-top)] ${
          isTransparentOverHero
            ? 'bg-gradient-to-b from-primary-950/75 to-transparent text-white border-b border-transparent'
            : 'bg-surface-card/95 backdrop-blur-md text-ink border-b border-border shadow-sm'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
          <Link
            to="/"
            onClick={closeMobile}
            className={`flex items-center gap-2.5 min-h-[44px] min-w-0 font-bold ${
              isTransparentOverHero ? 'text-white' : 'text-primary-900'
            }`}
          >
            <MasjidLogoMark
              className={
                isTransparentOverHero ? 'text-accent-200' : 'text-primary-800'
              }
            />
            <span className="min-w-0 flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-sm sm:text-base font-bold tracking-tight truncate">
                {masjidName}
              </span>
              <span
                className={`font-arabic text-base sm:text-lg ${
                  isTransparentOverHero ? 'text-accent-200' : 'text-primary-700'
                }`}
                lang="ar"
                dir="rtl"
              >
                {masjidArabic}
              </span>
            </span>
          </Link>

          <button
            ref={toggleBtnRef}
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-primary-nav"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className={`lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] shrink-0 rounded-xl border transition-colors cursor-pointer ${
              isTransparentOverHero
                ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                : 'border-border-strong bg-surface-card text-ink hover:bg-surface-muted'
            }`}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={desktopNavLinkClass}
              >
                {item.label}
              </NavLink>
            ))}

            {/* Accessible Islamic Tools dropdown */}
            <div ref={toolsRef} className="relative">
              <button
                type="button"
                aria-expanded={toolsOpen}
                aria-haspopup="menu"
                onClick={() => setToolsOpen((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' && !toolsOpen) {
                    e.preventDefault();
                    setToolsOpen(true);
                  }
                }}
                className={`inline-flex items-center gap-1 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isTransparentOverHero
                    ? 'text-white/90 hover:text-white hover:bg-white/10'
                    : 'text-ink-muted hover:text-primary-800 hover:bg-surface-muted'
                }`}
              >
                <span>Islamic Tools</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${toolsOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {toolsOpen && (
                <div
                  role="menu"
                  aria-label="Islamic Tools"
                  onKeyDown={(e) => {
                    const items = Array.from(e.currentTarget.querySelectorAll('a[role="menuitem"]'));
                    const idx = items.indexOf(document.activeElement);
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      items[(idx + 1) % items.length]?.focus();
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      items[(idx - 1 + items.length) % items.length]?.focus();
                    }
                  }}
                  className="absolute right-0 mt-1.5 w-52 rounded-xl border border-border bg-surface-card p-1.5 shadow-elevated z-50"
                >
                  {ISLAMIC_TOOL_ITEMS.map((tool) => (
                    <NavLink
                      key={tool.to}
                      to={tool.to}
                      role="menuitem"
                      onClick={() => setToolsOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center min-h-[40px] px-3 rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-primary-50 text-primary-900 font-semibold'
                            : 'text-ink hover:bg-surface-muted'
                        }`
                      }
                    >
                      {tool.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>

            <span
              aria-hidden="true"
              className={`h-5 w-px mx-2 ${
                isTransparentOverHero ? 'bg-white/25' : 'bg-border'
              }`}
            />

            {!loading && isAuthenticated ? (
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-semibold px-1 max-w-[120px] truncate ${
                    isTransparentOverHero ? 'text-primary-100' : 'text-ink'
                  }`}
                >
                  {user?.name}
                </span>
                <Button to={getDashboardPath(user)} size="sm">
                  Dashboard
                </Button>
                <Button
                  variant={isTransparentOverHero ? 'ghost' : 'outline'}
                  size="sm"
                  onClick={handleLogout}
                  className={
                    isTransparentOverHero
                      ? 'text-white border border-white/30 hover:bg-white/15 hover:text-white'
                      : ''
                  }
                >
                  Logout
                </Button>
              </div>
            ) : !loading ? (
              <div className="flex items-center gap-2">
                <Button
                  to="/login"
                  variant={isTransparentOverHero ? 'ghost' : 'outline'}
                  size="sm"
                  className={
                    isTransparentOverHero
                      ? 'text-white border border-white/35 hover:bg-white/15 hover:text-white'
                      : ''
                  }
                >
                  Login
                </Button>
                <Button to="/register" size="sm">
                  Register
                </Button>
              </div>
            ) : null}
          </nav>
        </div>
      </header>

      {/* Full-height accessible slide-in mobile navigation panel */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-end">
          <div
            aria-hidden="true"
            onClick={closeMobile}
            className="fixed inset-0 bg-primary-950/60 backdrop-blur-xs"
          />

          <nav
            ref={drawerRef}
            id="mobile-primary-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="relative z-10 w-[min(22rem,88vw)] h-dvh overflow-y-auto bg-surface-card text-ink shadow-2xl flex flex-col justify-between p-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-border">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MasjidLogoMark className="text-primary-800" />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-primary-900 truncate">
                      {masjidName}
                    </p>
                    <p className="font-arabic text-sm text-primary-700" lang="ar" dir="rtl">
                      {masjidArabic}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeMobile}
                  aria-label="Close navigation menu"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border-strong text-ink hover:bg-surface-muted cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                {PUBLIC_NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={mobileNavLinkClass}
                    onClick={closeMobile}
                  >
                    {item.label}
                  </NavLink>
                ))}

                <div className="pt-1 border-t border-border/60">
                  <button
                    type="button"
                    aria-expanded={mobileToolsOpen}
                    onClick={() => setMobileToolsOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between min-h-[48px] px-4 rounded-xl text-base font-medium text-ink hover:bg-surface-muted cursor-pointer"
                  >
                    <span>Islamic Tools</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${mobileToolsOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  {mobileToolsOpen && (
                    <div className="pl-3 space-y-1">
                      {ISLAMIC_TOOL_ITEMS.map((tool) => (
                        <NavLink
                          key={tool.to}
                          to={tool.to}
                          className={mobileNavLinkClass}
                          onClick={closeMobile}
                        >
                          {tool.label}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-border space-y-3">
              {!loading && isAuthenticated ? (
                <>
                  <p className="text-xs text-ink-muted">
                    Signed in as <strong className="text-ink">{user?.name}</strong>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button to={getDashboardPath(user)} onClick={closeMobile}>
                      Dashboard
                    </Button>
                    <Button variant="outline" onClick={handleLogout}>
                      Logout
                    </Button>
                  </div>
                </>
              ) : !loading ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button to="/login" variant="outline" onClick={closeMobile}>
                    Login
                  </Button>
                  <Button to="/register" onClick={closeMobile}>
                    Register
                  </Button>
                </div>
              ) : null}
            </div>
          </nav>
        </div>
      )}

      <main id="main" tabIndex={-1} className="flex-1 w-full min-h-[100svh]">
        <Outlet context={publicContext} />
      </main>

      <footer className="relative overflow-hidden bg-primary-950 text-primary-100 border-t border-primary-900 pb-[env(safe-area-inset-bottom)]">
        <PatternBackground tone="dark" />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-14 space-y-10">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
            {/* Brand & Socials */}
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center gap-2.5 text-white">
                <MasjidLogoMark className="text-accent-200" />
                <div>
                  <p className="font-display text-lg font-bold tracking-tight">
                    {masjidName}
                  </p>
                  <p className="font-arabic text-lg text-accent-200" lang="ar" dir="rtl">
                    {masjidArabic}
                  </p>
                </div>
              </div>
              <p className="text-sm text-primary-100/80 leading-relaxed">
                {settings?.tagline ||
                  'A peaceful sanctuary for daily prayer, reflection, and community service.'}
              </p>
              {settings?.openingNote && (
                <p className="text-xs text-accent-200/90">{settings.openingNote}</p>
              )}
              <SocialLinks
                facebookUrl={settings?.facebookUrl}
                instagramUrl={settings?.instagramUrl}
                youtubeUrl={settings?.youtubeUrl}
                tone="dark"
                className="pt-1"
              />
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-accent-200">
                Explore
              </h2>
              <ul className="space-y-1.5 text-sm">
                {[...PUBLIC_NAV_ITEMS, ...ISLAMIC_TOOL_ITEMS].map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="inline-flex items-center min-h-[36px] text-primary-100/85 hover:text-white hover:underline"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Daily Prayer Mini Timetable */}
            <div className="lg:col-span-3 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-accent-200">
                Today&apos;s Jamaat
              </h2>
              {footerPrayers.length > 0 ? (
                <ul className="space-y-1.5 text-sm">
                  {footerPrayers.map((p) => {
                    const info = getPrayerLabel(p.name);
                    return (
                      <li
                        key={p.name}
                        className="flex items-center justify-between gap-3 border-b border-white/10 pb-1 last:border-b-0"
                      >
                        <span className="text-primary-100/85">{info.label}</span>
                        <span className="font-semibold text-white tabular-nums">
                          {formatTime12h(p.jamaatTime)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-primary-100/70">
                  View verified daily timings on the Prayer Times page.
                </p>
              )}
            </div>

            {/* Contact Info */}
            <div className="lg:col-span-3 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-accent-200">
                Visit &amp; Contact
              </h2>
              <ul className="space-y-2 text-sm text-primary-100/85">
                {settings?.address && (
                  <li className="leading-relaxed break-words">{settings.address}</li>
                )}
                {settings?.phone && (
                  <li>
                    <a
                      href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}
                      className="hover:text-white hover:underline"
                    >
                      {settings.phone}
                    </a>
                  </li>
                )}
                {settings?.email && (
                  <li>
                    <a
                      href={`mailto:${settings.email}`}
                      className="hover:text-white hover:underline break-all"
                    >
                      {settings.email}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-white/15 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-primary-200/80">
            <p>
              &copy; {CURRENT_YEAR} {masjidName}. All rights reserved.
            </p>

            {import.meta.env.DEV && (
              <div className="flex flex-wrap items-center gap-1.5">
                {DEV_LINKS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="inline-flex items-center min-h-[32px] rounded border border-white/20 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-primary-100 hover:bg-white/15"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
