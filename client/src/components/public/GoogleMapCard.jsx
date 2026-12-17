import Card from '../ui/Card.jsx';
import Button from '../ui/Button.jsx';

const isEmbeddableMapUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  return url.includes('/maps/embed') || url.includes('output=embed');
};

/**
 * Shared Google Maps card with safe fallback when URL is not an embed URL.
 */
const GoogleMapCard = ({
  title = 'Location Map',
  iframeTitle = 'Masjid Al-Noor Location Map',
  googleMapsUrl,
  fallbackMessage = 'Interactive map preview will appear once an embedded Google Maps URL is configured.',
}) => {
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {isEmbeddableMapUrl(googleMapsUrl) ? (
        <iframe
          title={iframeTitle}
          src={googleMapsUrl}
          className="w-full h-64 rounded-xl border border-border"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      ) : (
        <div className="rounded-xl border border-dashed border-border-strong bg-surface-muted p-6 text-center space-y-3">
          <p className="text-sm text-ink-muted">{fallbackMessage}</p>
          {googleMapsUrl && (
            <Button
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              size="sm"
            >
              Open in Google Maps
            </Button>
          )}
        </div>
      )}
    </Card>
  );
};

export default GoogleMapCard;
