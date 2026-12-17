import { Link } from 'react-router-dom';
import Card from '../components/ui/Card.jsx';

/**
 * 404 Not Found page for unmatched frontend routes.
 */
const NotFound = () => {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <Card className="max-w-md w-full text-center space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
            404 Not Found
          </p>
          <h1 className="text-2xl font-bold text-slate-900">Page not found</h1>
          <p className="text-sm text-slate-600">
            The page you requested does not exist or has been moved.
          </p>
        </div>

        <Link
          to="/"
          className="inline-block rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
        >
          Back to Home
        </Link>
      </Card>
    </div>
  );
};

export default NotFound;
