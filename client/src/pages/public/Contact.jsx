import { useCallback } from 'react';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { getSettings } from '../../api/settings.api.js';
import { buildWhatsAppUrl } from '../../utils/maps.js';
import useFetch from '../../hooks/useFetch.js';
import useSeo from '../../hooks/useSeo.js';
import Card from '../../components/ui/Card.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import PageBanner from '../../components/public/PageBanner.jsx';
import Section from '../../components/public/Section.jsx';
import IconBadge from '../../components/public/IconBadge.jsx';
import SocialLinks from '../../components/public/SocialLinks.jsx';
import GoogleMapCard from '../../components/public/GoogleMapCard.jsx';

const Contact = () => {
  const fetcher = useCallback(({ signal }) => getSettings({ signal }), []);
  const { data: settings, loading, error, refetch } = useFetch(fetcher, []);

  useSeo({
    title: 'Contact',
    description: `Contact details, directions, and visitor hours for ${
      settings?.name || 'MASJID AL-NOOR'
    }.`,
  });

  const whatsAppUrl = buildWhatsAppUrl(settings?.whatsappNumber);

  return (
    <div>
      <PageBanner
        eyebrow="Visitor Information"
        title="Contact & Directions"
        arabicTitle={settings?.arabicName || 'مسجد النور'}
        description={`Reach out to ${settings?.name || 'MASJID AL-NOOR'} for inquiries and visitor directions.`}
      />

      <Section id="contact-details-heading" className="bg-surface">
        {loading ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Skeleton lines={6} />
            </div>
            <div className="lg:col-span-7">
              <Skeleton className="h-80" />
            </div>
          </div>
        ) : error ? (
          <ErrorMessage error={error} onRetry={refetch} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 items-start">
            <Card className="lg:col-span-5 space-y-6 shadow-elevated">
              <div>
                <h2
                  id="contact-details-heading"
                  className="font-display text-xl font-bold text-ink"
                >
                  Contact Information
                </h2>
                <p className="text-xs text-ink-muted mt-1">
                  Tap any link below to call, email, or message directly.
                </p>
              </div>

              <ul className="space-y-4 text-sm">
                {settings?.address && (
                  <li className="flex items-start gap-3">
                    <IconBadge>
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                    </IconBadge>
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">Address</p>
                      <p className="text-ink-muted break-words leading-relaxed">
                        {settings.address}
                      </p>
                    </div>
                  </li>
                )}

                {settings?.phone && (
                  <li className="flex items-start gap-3">
                    <IconBadge tone="gold">
                      <Phone className="h-4 w-4" aria-hidden="true" />
                    </IconBadge>
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">Phone</p>
                      <a
                        href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}
                        className="text-primary-700 hover:underline font-medium"
                      >
                        {settings.phone}
                      </a>
                    </div>
                  </li>
                )}

                {settings?.email && (
                  <li className="flex items-start gap-3">
                    <IconBadge>
                      <Mail className="h-4 w-4" aria-hidden="true" />
                    </IconBadge>
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">Email</p>
                      <a
                        href={`mailto:${settings.email}`}
                        className="text-primary-700 hover:underline font-medium break-all"
                      >
                        {settings.email}
                      </a>
                    </div>
                  </li>
                )}

                {whatsAppUrl && (
                  <li className="flex items-start gap-3">
                    <IconBadge tone="emerald">
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    </IconBadge>
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">WhatsApp</p>
                      <a
                        href={whatsAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary-700 hover:underline font-medium"
                      >
                        Message on WhatsApp ({settings.whatsappNumber})
                      </a>
                    </div>
                  </li>
                )}

                {settings?.openingNote && (
                  <li className="flex items-start gap-3">
                    <IconBadge tone="gold">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                    </IconBadge>
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">Hours &amp; Visiting</p>
                      <p className="text-ink-muted leading-relaxed">
                        {settings.openingNote}
                      </p>
                    </div>
                  </li>
                )}
              </ul>

              <SocialLinks
                facebookUrl={settings?.facebookUrl}
                instagramUrl={settings?.instagramUrl}
                youtubeUrl={settings?.youtubeUrl}
                tone="light"
                className="pt-2 border-t border-border"
              />
            </Card>

            <div className="lg:col-span-7">
              <GoogleMapCard
                title="Directions"
                iframeTitle="Masjid Al-Noor Directions Map"
                googleMapsUrl={settings?.googleMapsUrl}
                fallbackMessage="Use Google Maps for directions and arrival information."
              />
            </div>
          </div>
        )}
      </Section>
    </div>
  );
};

export default Contact;
