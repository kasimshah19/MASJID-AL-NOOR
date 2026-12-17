import { Link } from 'react-router-dom';
import OrnamentDivider from './OrnamentDivider.jsx';

/**
 * Consistent public page section with generous vertical rhythm, optional eyebrow,
 * display heading, ornament divider, and optional view-all link.
 */
const Section = ({
  id,
  eyebrow,
  title,
  subtitle,
  actionTo,
  actionLabel,
  align = 'center',
  className = '',
  children,
}) => {
  const isCentered = align === 'center';

  return (
    <section
      aria-labelledby={id}
      className={`py-14 sm:py-16 md:py-24 ${className}`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        {(title || eyebrow) && (
          <div
            className={
              isCentered
                ? 'text-center max-w-2xl mx-auto space-y-3'
                : 'flex flex-col sm:flex-row sm:items-end justify-between gap-4'
            }
          >
            <div className="space-y-2.5">
              {eyebrow && (
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-700">
                  {eyebrow}
                </p>
              )}
              {title && (
                <h2
                  id={id}
                  className="font-display text-section-title font-bold tracking-tight text-ink"
                >
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
                  {subtitle}
                </p>
              )}
              {isCentered && (
                <OrnamentDivider className="pt-2" />
              )}
            </div>

            {actionTo && actionLabel && (
              <div className={isCentered ? 'pt-1' : 'shrink-0'}>
                <Link
                  to={actionTo}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-sm font-semibold text-primary-700 hover:text-primary-800 hover:underline"
                >
                  {actionLabel} →
                </Link>
              </div>
            )}
          </div>
        )}

        {children}
      </div>
    </section>
  );
};

export default Section;
