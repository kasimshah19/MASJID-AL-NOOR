/**
 * Accessible loading spinner.
 * Props: label (string), size ('sm'|'md'|'lg'), className.
 */
const SIZE_CLASSES = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
};

const Spinner = ({ label = 'Loading...', size = 'md', className = '' }) => {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-3 py-8 text-ink-muted ${className}`}
    >
      <span
        aria-hidden="true"
        className={`${
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        } animate-spin rounded-full border-2 border-primary-600 border-t-transparent`}
      />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
};

export default Spinner;
