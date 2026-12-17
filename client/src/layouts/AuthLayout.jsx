import { Link, Outlet } from 'react-router-dom';

/**
 * Placeholder layout for authentication pages.
 */
const AuthLayout = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 px-4">
      <div className="mb-6 text-center">
        <Link to="/" className="text-xl font-bold text-emerald-800">
          MASJID AL-NOOR | مسجد النور
        </Link>
      </div>
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-sm border border-slate-200">
        <Outlet />
      </div>
    </div>
  );
};

export default AuthLayout;
