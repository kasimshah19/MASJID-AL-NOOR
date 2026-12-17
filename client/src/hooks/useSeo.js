import { useEffect } from 'react';

const upsertMeta = (attrName, attrValue, content) => {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

/**
 * Sets document.title along with standard meta description and Open Graph tags.
 */
const useSeo = ({ title, description, image }) => {
  useEffect(() => {
    const fullTitle = title
      ? `${title} | MASJID AL-NOOR`
      : 'MASJID AL-NOOR | مسجد النور';

    document.title = fullTitle;
    upsertMeta('property', 'og:title', fullTitle);

    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
    }

    if (image) {
      upsertMeta('property', 'og:image', image);
    }
  }, [title, description, image]);
};

export default useSeo;
