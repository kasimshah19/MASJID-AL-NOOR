const ErrorMessage = ({ error, onRetry }) => {
  const message =
    typeof error === 'string'
      ? error
      : error?.message || 'Something went wrong while loading data.';

  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Unable to load data</p>
          <p className="text-sm text-rose-700">{message}</p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="self-start sm:self-auto rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer"
          >
            Retry
          </button>
        )}
      </div>

      {Array.isArray(error?.errors) && error.errors.length > 0 && (
        <ul className="list-disc list-inside text-xs text-rose-800 space-y-1">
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
