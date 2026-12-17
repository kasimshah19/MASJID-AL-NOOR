import PatternBackground from './PatternBackground.jsx';
import OrnamentDivider from './OrnamentDivider.jsx';

/**
 * Refined emerald gradient + geometric pattern page header for inner public routes
 * (Prayer Times, Announcements, Detail, About, Contact).
 */
const PageBanner = ({ eyebrow, title, arabicTitle, description, actions }) => {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-primary-950 via-primary-900 to-primary-800 text-white pt-24 pb-12 sm:pt-28 sm:pb-16 border-b border-primary-900">
      <PatternBackground tone="dark" />
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            {eyebrow && (
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-200">
                {eyebrow}
              </p>
            )}
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="font-display text-section-title font-bold tracking-tight text-white">
                {title}
              </h1>
              {arabicTitle && (
                <span
                  className="font-arabic text-2xl sm:text-3xl text-accent-200"
                  dir="rtl"
                  lang="ar"
                >
                  {arabicTitle}
                </span>
              )}
            </div>
            {description && (
              <p className="text-sm sm:text-base text-primary-100/90 leading-relaxed">
                {description}
              </p>
            )}
            <OrnamentDivider tone="dark" className="justify-start pt-1" />
          </div>

          {actions && <div className="shrink-0 flex flex-wrap gap-2">{actions}</div>}
        </div>
      </div>
    </section>
  );
};

export default PageBanner;
