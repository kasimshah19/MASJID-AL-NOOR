import { useEffect } from 'react';

const TONE_CLASSES = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-rose-200 bg-rose-50 text-rose-900',
};

/**
 * Dismissible status toast banner.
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

  const toneClass = TONE_CLASSES[toast.tone] || TONE_CLASSES.success;

  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-sm font-medium ${toneClass}`}
    >
      <span>{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer"
      >
        ✕
      </button>
    </div>
  );
};

export default Toast;
