/**
 * Safe external social links rendering inline SVG icons only for URLs that exist in settings.
 */
const SocialLinks = ({
  facebookUrl,
  instagramUrl,
  youtubeUrl,
  tone = 'dark',
  className = '',
}) => {
  const links = [
    {
      key: 'facebook',
      url: facebookUrl,
      label: 'Facebook',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
          <path d="M13.5 9H16V6h-2.5C11.6 6 10 7.6 10 9.5V11H8v3h2v7h3v-7h2.4l.6-3H13v-1.5c0-.3.2-.5.5-.5Z" />
        </svg>
      ),
    },
    {
      key: 'instagram',
      url: instagramUrl,
      label: 'Instagram',
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
    {
      key: 'youtube',
      url: youtubeUrl,
      label: 'YouTube',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
          <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8ZM10 15.1V8.9L15.4 12 10 15.1Z" />
        </svg>
      ),
    },
  ].filter((item) => Boolean(item.url));

  if (links.length === 0) return null;

  const btnStyle =
    tone === 'dark'
      ? 'border-white/20 bg-white/10 text-primary-100 hover:bg-white/20 hover:text-white'
      : 'border-border-strong bg-surface-card text-ink-muted hover:bg-primary-50 hover:text-primary-800';

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {links.map((item) => (
        <a
          key={item.key}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${btnStyle}`}
        >
          {item.icon}
        </a>
      ))}
    </div>
  );
};

export default SocialLinks;
