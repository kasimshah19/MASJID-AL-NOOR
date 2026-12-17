import { Link, NavLink, Outlet } from 'react-router-dom';

const navLinkClass = ({ isActive }) =>
  `px-2 py-1 rounded-md transition-colors ${
    isActive
      ? 'bg-emerald-50 text-emerald-800 font-semibold'
      : 'text-slate-600 hover:text-emerald-700'
  }`;

/**
 * Layout for public-facing Masjid pages.
 */
const PublicLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-lg text-emerald-800">
            <span>MASJID AL-NOOR</span>
            <span className="font-arabic text-xl" lang="ar" dir="rtl">
              مسجد النور
            </span>
          </Link>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-2 sm:gap-3 text-sm font-medium">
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
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="max-w-5xl mx-auto px-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            MASJID AL-NOOR (<span className="font-arabic" lang="ar" dir="rtl">مسجد النور</span>)
          </span>
          {import.meta.env.DEV && (
            <Link
              to="/dev/status"
              className="rounded border border-slate-300 px-2 py-0.5 font-mono text-slate-600 hover:bg-slate-100"
            >
              Dev
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
