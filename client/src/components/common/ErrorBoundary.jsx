import { Component } from 'react';
import Button from '../ui/Button.jsx';
import Card from '../ui/Card.jsx';

/**
 * Global React ErrorBoundary catching unexpected render errors across the app.
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-surface px-4">
          <Card className="max-w-md w-full text-center space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-danger-700">
              Application Error
            </p>
            <h1 className="text-2xl font-bold text-ink">Something went wrong</h1>
            <p className="text-sm text-ink-muted">
              An unexpected error occurred while rendering this page.
            </p>

            {import.meta.env.DEV && this.state.error && (
              <pre className="rounded-lg border border-border bg-surface-muted p-3 text-left text-xs text-danger-800 overflow-auto">
                <code>{this.state.error.message}</code>
              </pre>
            )}

            <div className="flex justify-center gap-3 pt-2">
              <Button onClick={this.handleReset}>Retry</Button>
              <Button variant="outline" href="/">
                Home
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
