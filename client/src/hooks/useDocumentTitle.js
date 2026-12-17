import { useEffect } from 'react';

/**
 * Set the browser document title consistently across pages.
 */
const useDocumentTitle = (title) => {
  useEffect(() => {
    document.title = title
      ? `${title} | MASJID AL-NOOR`
      : 'MASJID AL-NOOR | مسجد النور';
  }, [title]);
};

export default useDocumentTitle;
