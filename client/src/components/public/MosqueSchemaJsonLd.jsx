import { useEffect } from 'react';
import { buildMosqueJsonLd } from '../../utils/maps.js';

/**
 * Injects serialized schema.org JSON-LD into <head> using textContent (no dangerouslySetInnerHTML).
 */
const MosqueSchemaJsonLd = ({ settings, url }) => {
  useEffect(() => {
    const payload = buildMosqueJsonLd(settings, url);
    const scriptId = 'masjid-mosque-jsonld';
    let script = document.getElementById(scriptId);

    if (!payload) {
      script?.remove();
      return undefined;
    }

    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }

    script.textContent = JSON.stringify(payload);

    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [settings, url]);

  return null;
};

export default MosqueSchemaJsonLd;
