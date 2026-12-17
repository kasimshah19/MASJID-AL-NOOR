/**
 * Subtle geometric diamond lattice overlay using pure CSS gradients
 * (decorative only, avoids heavy inline SVG <pattern> rasterization).
 */
const PatternBackground = ({ tone = 'dark', className = '' }) => {
  const lineColor =
    tone === 'dark' ? 'rgba(253, 230, 138, 0.06)' : 'rgba(6, 95, 70, 0.05)';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      style={{
        backgroundImage: `repeating-linear-gradient(45deg, ${lineColor} 0 1px, transparent 1px 40px), repeating-linear-gradient(-45deg, ${lineColor} 0 1px, transparent 1px 40px)`,
      }}
    />
  );
};

export default PatternBackground;
