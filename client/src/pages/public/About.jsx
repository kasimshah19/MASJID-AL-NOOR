import { useCallback } from 'react';
import { BookOpen, Clock, HeartHandshake, Sparkles, Users } from 'lucide-react';
import { getSettings } from '../../api/settings.api.js';
import { ABOUT_PILLARS } from '../../config/aboutValues.js';
import useFetch from '../../hooks/useFetch.js';
import useSeo from '../../hooks/useSeo.js';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import PageBanner from '../../components/public/PageBanner.jsx';
import Section from '../../components/public/Section.jsx';
import RevealOnScroll from '../../components/public/RevealOnScroll.jsx';
import OrnamentDivider from '../../components/public/OrnamentDivider.jsx';
import IconBadge from '../../components/public/IconBadge.jsx';
import ResponsiveImage from '../../components/public/ResponsiveImage.jsx';

const PILLAR_ICONS = {
  clock: Clock,
  users: Users,
  book: BookOpen,
  heart: HeartHandshake,
};

const About = () => {
  const fetcher = useCallback(({ signal }) => getSettings({ signal }), []);
  const { data: settings, loading, error, refetch } = useFetch(fetcher, []);

  useSeo({
    title: 'About',
    description:
      settings?.tagline ||
      `Learn more about ${settings?.name || 'MASJID AL-NOOR'} and what we offer to the congregation.`,
  });

  const masjidName = settings?.name || 'MASJID AL-NOOR';

  return (
    <div>
      <PageBanner
        eyebrow="Our Sanctuary"
        title={`About ${masjidName}`}
        arabicTitle={settings?.arabicName || 'مسجد النور'}
        description={
          settings?.tagline ||
          'A welcoming place of worship, learning, and community fellowship.'
        }
      />

      <Section id="about-overview-heading" className="bg-surface-card">
        {loading ? (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Skeleton lines={6} />
            </div>
            <div className="lg:col-span-5">
              <Skeleton className="h-64" />
            </div>
          </div>
        ) : error ? (
          <ErrorMessage error={error} onRetry={refetch} />
        ) : (
          <div className="grid gap-10 lg:grid-cols-12 items-center">
            <RevealOnScroll className="lg:col-span-7 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-700">
                  Community Overview
                </p>
                <h2
                  id="about-overview-heading"
                  className="font-display text-section-title font-bold text-ink"
                >
                  {masjidName}
                </h2>
              </div>
              <OrnamentDivider className="justify-start" />

              <p className="text-base text-ink-muted leading-relaxed whitespace-pre-wrap">
                {settings?.aboutText || settings?.welcomeMessage}
              </p>

              {(settings?.establishedYear || settings?.openingNote) && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {settings.establishedYear && (
                    <Badge variant="neutral">
                      <Sparkles className="h-3.5 w-3.5 text-accent-700" aria-hidden="true" />
                      Established {settings.establishedYear}
                    </Badge>
                  )}
                  {settings.openingNote && (
                    <Badge variant="primary">{settings.openingNote}</Badge>
                  )}
                </div>
              )}
            </RevealOnScroll>

            <RevealOnScroll delayMs={100} className="lg:col-span-5 flex justify-center">
              <div className="w-full max-w-md rounded-t-[7rem] rounded-b-3xl border-2 border-accent-300/70 bg-primary-950 overflow-hidden shadow-elevated">
                <ResponsiveImage
                  src={settings?.photoUrl}
                  fallbackSrc="/images/masjid-default.svg"
                  alt={`${masjidName} prayer hall`}
                  width={900}
                  height={720}
                  className="w-full aspect-[5/4] object-cover"
                />
              </div>
            </RevealOnScroll>
          </div>
        )}
      </Section>

      <Section
        id="what-we-offer-heading"
        eyebrow="Life at the Masjid"
        title="What We Offer"
        subtitle="Core pillars supporting daily worship and an open, caring local community."
        className="bg-surface border-t border-border"
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {ABOUT_PILLARS.map((pillar, idx) => {
            const Icon = PILLAR_ICONS[pillar.iconName] || Clock;
            return (
              <RevealOnScroll key={pillar.key} delayMs={idx * 60}>
                <Card className="h-full space-y-3 shadow-elevated/60 hover:-translate-y-0.5 transition-transform">
                  <IconBadge tone={idx % 2 === 0 ? 'emerald' : 'gold'}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </IconBadge>
                  <h3 className="font-display text-lg font-bold text-ink">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-ink-muted leading-relaxed">
                    {pillar.description}
                  </p>
                </Card>
              </RevealOnScroll>
            );
          })}
        </div>
      </Section>
    </div>
  );
};

export default About;
