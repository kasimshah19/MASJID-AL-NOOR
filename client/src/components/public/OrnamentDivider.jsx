/**
 * Delicate warm gold hairline divider with a centered geometric star ornament.
 */
const OrnamentDivider = ({ tone = 'light', className = '' }) => {
  const lineColor =
    tone === 'dark'
      ? 'from-transparent via-accent-300/45 to-transparent'
      : 'from-transparent via-accent-600/35 to-transparent';
  const diamondFill = tone === 'dark' ? 'text-accent-300' : 'text-accent-600';

  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center gap-3 ${className}`}
    >
      <span className={`h-px w-16 sm:w-24 bg-gradient-to-r ${lineColor}`} />
      <svg
        viewBox="0 0 20 20"
        className={`h-3.5 w-3.5 shrink-0 ${diamondFill}`}
        fill="currentColor"
      >
        <path d="M10 1L12.7 7.3L19 10L12.7 12.7L10 19L7.3 12.7L1 10L7.3 7.3L10 1Z" />
      </svg>
      <span className={`h-px w-16 sm:w-24 bg-gradient-to-r ${lineColor}`} />
    </div>
  );
};

export default OrnamentDivider;
