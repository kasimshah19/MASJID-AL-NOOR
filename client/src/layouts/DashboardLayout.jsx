import { Link, Outlet } from 'react-router-dom';

/**
 * Placeholder layout for role-based dashboard pages.
 */
const DashboardLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-emerald-900 text-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <span className="font-bold">MASJID AL-NOOR Dashboard</span>
          <nav className="flex gap-4 text-sm">
            <Link to="/dashboard/admin" className="hover:underline">Admin</Link>
            <Link to="/dashboard/imam" className="hover:underline">Imam</Link>
            <Link to="/dashboard/member" className="hover:underline">Member</Link>
            <Link to="/" className="hover:underline">Public Site</Link>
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
