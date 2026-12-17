import { Link, Outlet } from 'react-router-dom';
import Card from '../components/ui/Card.jsx';

/**
 * Clean centered layout for authentication pages (Login and Register).
 */
const AuthLayout = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-surface px-4 py-10">
      <div className="mb-6 text-center space-y-1.5">
        <Link to="/" className="inline-block space-y-0.5">
          <p
            className="font-arabic text-3xl font-bold text-primary-800"
            dir="rtl"
            lang="ar"
          >
            مسجد النور
          </p>
          <p className="text-xl font-extrabold tracking-tight text-ink">
            MASJID AL-NOOR
          </p>
        </Link>
        <div>
          <Link
            to="/"
            className="text-xs font-medium text-primary-700 hover:underline"
          >
            ← Back to Home
          </Link>
        </div>
      </div>

      <main className="w-full max-w-md">
        <Card padding="lg">
          <Outlet />
        </Card>
      </main>

      <footer className="mt-6 text-center text-xs text-ink-muted">
        MASJID AL-NOOR Community Portal — Protected with httpOnly cookies
      </footer>
    </div>
  );
};

export default AuthLayout;
