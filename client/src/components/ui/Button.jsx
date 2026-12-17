import { Link } from 'react-router-dom';

const VARIANT_CLASSES = {
  primary:
    'bg-primary-700 text-white hover:bg-primary-800 border border-transparent',
  secondary:
    'bg-accent-600 text-white hover:bg-accent-700 border border-transparent',
  outline:
    'bg-surface-card text-ink border border-border-strong hover:bg-surface-muted',
  ghost: 'bg-transparent text-ink-muted hover:bg-surface-muted hover:text-ink border border-transparent',
  danger:
    'bg-danger-700 text-white hover:bg-danger-800 border border-transparent',
};

const SIZE_CLASSES = {
  sm: 'min-h-[36px] sm:min-h-[36px] px-3 py-1.5 text-xs',
  md: 'min-h-[44px] px-4 py-2 text-sm',
  lg: 'min-h-[48px] px-5 py-2.5 text-base',
};

/**
 * Reusable Button component supporting variants, sizes, loading state, and Router Link rendering.
 * Props: variant ('primary'|'secondary'|'outline'|'ghost'|'danger'), size ('sm'|'md'|'lg'),
 * loading, disabled, to (renders React Router Link), href (renders anchor), type, className.
 */
const Button = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  to,
  href,
  type = 'button',
  className = '',
  children,
  ...rest
}) => {
  const baseClasses =
    'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
  const classes = `${baseClasses} ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${
    SIZE_CLASSES[size] || SIZE_CLASSES.md
  } ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={classes} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
};

export default Button;
