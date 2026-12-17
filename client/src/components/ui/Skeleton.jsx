/**
 * Lightweight skeleton placeholder block for loading states.
 * Props: className, lines (number — renders stacked skeleton rows when > 1).
 */
const Skeleton = ({ lines = 1, className = '' }) => {
  if (lines > 1) {
    return (
      <div aria-hidden="true" className={`space-y-3 ${className}`}>
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className={`h-4 animate-pulse rounded-md bg-slate-200 ${
              idx === lines - 1 ? 'w-2/3' : 'w-full'
            }`}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`h-4 w-full animate-pulse rounded-md bg-slate-200 ${className}`}
    />
  );
};

export default Skeleton;
