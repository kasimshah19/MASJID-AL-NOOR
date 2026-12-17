import { forwardRef } from 'react';

/**
 * Accessible select dropdown styled to match design-system form controls.
 * Props: invalid (boolean), className, children (<option> items), plus standard select props.
 */
const Select = forwardRef(({ invalid = false, className = '', children, ...props }, ref) => {
  return (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`w-full min-h-[44px] rounded-lg border bg-surface-card px-3 py-2 text-sm text-ink transition-colors ${
        invalid
          ? 'border-danger-700 focus:border-danger-700'
          : 'border-border-strong focus:border-primary-600'
      } disabled:bg-surface-muted disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      {children}
    </select>
  );
});

Select.displayName = 'Select';

export default Select;
