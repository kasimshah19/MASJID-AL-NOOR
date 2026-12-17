import { forwardRef } from 'react';

/**
 * Accessible text input using design-system tokens and 44px touch target height.
 * Props: invalid (boolean), className, plus standard HTML input props.
 */
const Input = forwardRef(({ invalid = false, className = '', ...props }, ref) => {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`w-full min-h-[44px] rounded-lg border bg-surface-card px-3.5 py-2 text-base text-ink placeholder:text-slate-400 transition-colors ${
        invalid
          ? 'border-danger-700 focus:border-danger-700'
          : 'border-border-strong focus:border-primary-600'
      } disabled:bg-surface-muted disabled:opacity-60 ${className}`}
      {...props}
    />
  );
});

Input.displayName = 'Input';

export default Input;
