const VARIANT_CLASSES = {
  neutral: 'bg-surface-muted text-ink border-border',
  primary: 'bg-primary-100 text-primary-900 border-primary-200',
  accent: 'bg-accent-100 text-accent-800 border-accent-200',
  success: 'bg-success-50 text-success-800 border-success-200',
  warning: 'bg-warning-50 text-warning-900 border-warning-200',
  danger: 'bg-danger-50 text-danger-800 border-danger-200',
  info: 'bg-info-50 text-info-900 border-info-200',
};

/**
 * Compact pill badge using semantic theme tokens.
 * Props: variant ('neutral'|'primary'|'accent'|'success'|'warning'|'danger'|'info'), className.
 */
const Badge = ({ variant = 'neutral', className = '', children }) => {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
};

export default Badge;
