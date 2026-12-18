import useAuth from '../hooks/useAuth.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { getDashboardPath } from '../utils/roleRedirect.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import RoleBadges from '../components/ui/RoleBadges.jsx';

/**
 * 403 Forbidden page rendered in place when an authenticated user lacks role/permission access.
 */
const Forbidden = () => {
  useDocumentTitle('Access Denied');
  const { user } = useAuth();
  const dashboardPath = getDashboardPath(user);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <Card className="max-w-md w-full text-center space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-danger-700">
            403 Forbidden
          </p>
          <h1 className="text-2xl font-bold text-ink">Access denied</h1>
          <p className="text-sm text-ink-muted">
            You do not have permission to view this page.
          </p>
          {user && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-ink-muted pt-1">
              <span>Current roles:</span>
              <RoleBadges user={user} />
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          <Button to={dashboardPath} size="sm">
            Go to my dashboard
          </Button>
          <Button to="/" variant="outline" size="sm">
            Home
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default Forbidden;
