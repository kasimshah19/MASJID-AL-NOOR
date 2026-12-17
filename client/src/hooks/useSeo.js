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

const removeMeta = (attrName, attrValue) => {
  const el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (el) el.remove();
};

/**
 * Sets document.title along with standard meta description, Open Graph, and optional noindex tags.
 */
const useSeo = ({ title, description, image, noIndex = false } = {}) => {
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

    if (noIndex) {
      upsertMeta('name', 'robots', 'noindex, nofollow');
    } else {
      removeMeta('name', 'robots');
    }
  }, [title, description, image, noIndex]);
};

export default useSeo;
