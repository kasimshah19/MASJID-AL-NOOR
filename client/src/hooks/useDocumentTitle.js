import { useEffect } from 'react';

/**
 * Set the browser document title consistently across pages and optionally mark noindex.
 */
const useDocumentTitle = (title, { noIndex = false } = {}) => {
  useEffect(() => {
    document.title = title
      ? `${title} | MASJID AL-NOOR`
      : 'MASJID AL-NOOR | مسجد النور';

    let robotsMeta = document.head.querySelector('meta[name="robots"]');
    if (noIndex) {
      if (!robotsMeta) {
        robotsMeta = document.createElement('meta');
        robotsMeta.setAttribute('name', 'robots');
        document.head.appendChild(robotsMeta);
      }
      robotsMeta.setAttribute('content', 'noindex, nofollow');
    } else if (robotsMeta) {
      robotsMeta.remove();
    }
  }, [title, noIndex]);
};

export default useDocumentTitle;
