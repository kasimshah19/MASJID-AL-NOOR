/**
 * Glassmorphic container with solid surface fallback for crisp legibility over patterns/photos.
 */
const GlassCard = ({ tone = 'light', padding = 'md', className = '', children }) => {
  const paddings = {
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-6 sm:p-8',
  };

  const tones =
    tone === 'dark'
      ? 'bg-primary-950/80 backdrop-blur-xs border border-white/15 text-white shadow-glass'
      : 'bg-surface-card/95 backdrop-blur-xs border border-border/90 text-ink shadow-elevated';

  return (
    <div className={`rounded-2xl ${tones} ${paddings[padding]} ${className}`}>
      {children}
    </div>
  );
};

export default GlassCard;
