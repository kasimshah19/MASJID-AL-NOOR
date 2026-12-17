import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

const TONE_CLASSES = {
  success: 'border-success-200 bg-success-50 text-success-800',
  error: 'border-danger-200 bg-danger-50 text-danger-900',
};

/**
 * Accessible dismissible notification toast using aria-live and icon indicators.
 * Props: toast ({ tone: 'success'|'error', message: string } | null), onDismiss.
 */
const Toast = ({ toast, onDismiss }) => {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => {
      onDismiss?.();
    }, 4500);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.tone === 'error';
  const toneClass = isError ? TONE_CLASSES.error : TONE_CLASSES.success;

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-sm font-medium ${toneClass}`}
    >
      <div className="flex items-center gap-2">
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>{toast.message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="inline-flex h-7 w-7 items-center justify-center rounded-md opacity-75 hover:opacity-100 cursor-pointer"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
};

export default Toast;
