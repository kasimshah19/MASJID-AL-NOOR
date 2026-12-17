import useDocumentTitle from '../hooks/useDocumentTitle.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';

/**
 * 404 Not Found page rendered inside PublicLayout for unmatched routes.
 */
const NotFound = () => {
  useDocumentTitle('Page Not Found');

  return (
    <div className="min-h-[65vh] flex items-center justify-center px-4 pt-28 pb-16">
      <Card className="max-w-md w-full text-center space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
            404 Not Found
          </p>
          <h1 className="text-2xl font-bold text-ink">Page not found</h1>
          <p className="text-sm text-ink-muted">
            The page you requested does not exist or has been moved.
          </p>
        </div>

        <Button to="/" size="sm">
          Back to Home
        </Button>
      </Card>
    </div>
  );
};

export default NotFound;
