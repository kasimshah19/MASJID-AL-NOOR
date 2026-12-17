import { AlertTriangle } from 'lucide-react';
import Button from './Button.jsx';

/**
 * Accessible error banner with optional Retry action and field errors list.
 * Props: error (string | { message, errors }), onRetry (() => void).
 */
const ErrorMessage = ({ error, onRetry }) => {
  const message =
    typeof error === 'string'
      ? error
      : error?.message || 'Something went wrong while loading data.';

  return (
    <div
      role="alert"
      className="rounded-2xl border border-danger-200 bg-danger-50 p-4 text-danger-900 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="h-5 w-5 shrink-0 text-danger-700 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Unable to load data</p>
            <p className="text-sm text-danger-800">{message}</p>
          </div>
        </div>
        {onRetry && (
          <Button variant="danger" size="sm" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>

      {Array.isArray(error?.errors) && error.errors.length > 0 && (
        <ul className="list-disc list-inside text-xs text-danger-800 space-y-1 pl-7">
          {error.errors.map((item, idx) => (
            <li key={`${item.field}-${idx}`}>
              <span className="font-medium">{item.field}:</span> {item.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ErrorMessage;
