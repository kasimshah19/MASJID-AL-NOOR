import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router-dom';
import Button from '../ui/Button.jsx';
import Card from '../ui/Card.jsx';

/**
 * Router-level errorElement rendered when a route throws or fails to load.
 */
const RouteErrorBoundary = () => {
  const error = useRouteError();
  const navigate = useNavigate();

  const devDetail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error?.message || String(error || '');

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface px-4">
      <Card className="max-w-md w-full text-center space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-danger-700">
          Route Error
        </p>
        <h1 className="text-2xl font-bold text-ink">Something went wrong</h1>
        <p className="text-sm text-ink-muted">
          We encountered a problem loading this page.
        </p>

        {import.meta.env.DEV && devDetail && (
          <pre className="rounded-lg border border-border bg-surface-muted p-3 text-left text-xs text-danger-800 overflow-auto">
            <code>{devDetail}</code>
          </pre>
        )}

        <div className="flex justify-center gap-3 pt-2">
          <Button onClick={() => navigate(0)}>Retry</Button>
          <Button variant="outline" to="/">
            Home
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default RouteErrorBoundary;
