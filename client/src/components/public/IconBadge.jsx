/**
 * Soft rounded emerald or gold icon container for feature pillars and contact tiles.
 */
const IconBadge = ({ children, tone = 'emerald', className = '' }) => {
  const toneClasses =
    tone === 'gold'
      ? 'bg-accent-50 text-accent-700 border-accent-200'
      : 'bg-primary-50 text-primary-700 border-primary-200';

  return (
    <div
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${toneClasses} ${className}`}
    >
      {children}
    </div>
  );
};

export default IconBadge;
