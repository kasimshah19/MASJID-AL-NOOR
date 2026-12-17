import { ExternalLink, MapPin } from 'lucide-react';
import { isEmbedUrl } from '../../utils/maps.js';
import Card from '../ui/Card.jsx';
import Button from '../ui/Button.jsx';

/**
 * Shared Google Maps card: embeds an interactive iframe ONLY for validated
 * https://www.google.com/maps/embed URLs; otherwise renders a clean link card.
 */
const GoogleMapCard = ({
  title = 'Location Map',
  iframeTitle = 'Masjid Al-Noor Location Map',
  googleMapsUrl,
  fallbackMessage = 'Open Google Maps for turn-by-turn directions to the masjid.',
}) => {
  const canEmbed = isEmbedUrl(googleMapsUrl);

  return (
    <Card className="space-y-4 shadow-elevated border-border/90 h-full flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700 border border-primary-200">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
        </div>

        {canEmbed ? (
          <iframe
            title={iframeTitle}
            src={googleMapsUrl}
            className="w-full h-72 sm:h-80 rounded-2xl border border-border"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            sandbox="allow-scripts allow-same-origin"
          />
        ) : (
          <div className="rounded-2xl border border-dashed border-border-strong bg-surface-muted/70 p-8 text-center space-y-4">
            <p className="text-sm text-ink-muted leading-relaxed max-w-sm mx-auto">
              {fallbackMessage}
            </p>
            {googleMapsUrl && (
              <Button
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                size="md"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Open in Google Maps
              </Button>
            )}
          </div>
        )}
      </div>

      {canEmbed && googleMapsUrl && (
        <div className="flex justify-end">
          <Button
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="outline"
            size="sm"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Open in Google Maps
          </Button>
        </div>
      )}
    </Card>
  );
};

export default GoogleMapCard;
