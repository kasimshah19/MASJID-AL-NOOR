import { Link, Outlet } from 'react-router-dom';

/**
 * Layout for authentication pages (Login and Register).
 */
const AuthLayout = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 px-4 py-10">
      <div className="mb-6 text-center space-y-1">
        <Link to="/" className="inline-block">
          <p className="font-arabic text-3xl font-bold text-emerald-800" dir="rtl" lang="ar">
            مسجد النور
          </p>
          <p className="text-xl font-extrabold tracking-tight text-slate-900">
            MASJID AL-NOOR
          </p>
        </Link>
      </div>

      <main className="w-full max-w-md rounded-2xl bg-white p-6 sm:p-8 shadow-sm border border-slate-200">
        <Outlet />
      </main>
    </div>
  );
};

export default AuthLayout;
