import { forwardRef } from 'react';

/**
 * Accessible multi-line textarea control.
 * Props: invalid (boolean), className, plus standard textarea props.
 */
const Textarea = forwardRef(({ invalid = false, className = '', ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`w-full min-h-[96px] rounded-lg border bg-surface-card px-3.5 py-2.5 text-base text-ink placeholder:text-slate-400 transition-colors ${
        invalid
          ? 'border-danger-700 focus:border-danger-700'
          : 'border-border-strong focus:border-primary-600'
      } disabled:bg-surface-muted disabled:opacity-60 ${className}`}
      {...props}
    />
  );
});

Textarea.displayName = 'Textarea';

export default Textarea;
