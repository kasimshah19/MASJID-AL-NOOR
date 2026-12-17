import { Link, Outlet } from 'react-router-dom';

/**
 * Placeholder layout for public-facing pages.
 */
const PublicLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <Link to="/" className="font-bold text-lg text-emerald-800">
            MASJID AL-NOOR | مسجد النور
          </Link>
          <nav className="flex flex-wrap gap-4 text-sm font-medium text-slate-600">
            <Link to="/" className="hover:text-emerald-700">Home</Link>
            <Link to="/prayer-times" className="hover:text-emerald-700">Prayer Times</Link>
            <Link to="/announcements" className="hover:text-emerald-700">Announcements</Link>
            <Link to="/about" className="hover:text-emerald-700">About</Link>
            <Link to="/contact" className="hover:text-emerald-700">Contact</Link>
            <Link to="/login" className="text-emerald-700 hover:underline">Login</Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-10">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        MASJID AL-NOOR (مسجد النور) — Phase 0 Foundation
      </footer>
    </div>
  );
};

export default PublicLayout;
