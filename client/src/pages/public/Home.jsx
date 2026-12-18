import { useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Calendar, ChevronDown, Clock, MapPin, Phone, Sparkles } from 'lucide-react';
import { getSettings } from '../../api/settings.api.js';
import { getPrayerTimes } from '../../api/prayerTimes.api.js';
import { list as listAnnouncements } from '../../api/announcements.api.js';
import { DAILY_PRAYER_ORDER, PRAYERS } from '../../config/permissions.js';
import useFetch from '../../hooks/useFetch.js';
import useCountdown from '../../hooks/useCountdown.js';
import useSeo from '../../hooks/useSeo.js';
import { getPrayerLabel } from '../../utils/prayerLabels.js';
import { formatDate } from '../../utils/formatDate.js';
import { formatHijriDate } from '../../utils/hijriLabels.js';
import { formatCountdown, formatTime12h } from '../../utils/formatTime.js';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import AnnouncementBadge from '../../components/public/AnnouncementBadge.jsx';
import Section from '../../components/public/Section.jsx';
import RevealOnScroll from '../../components/public/RevealOnScroll.jsx';
import GlassCard from '../../components/public/GlassCard.jsx';
import OrnamentDivider from '../../components/public/OrnamentDivider.jsx';
import PatternBackground from '../../components/public/PatternBackground.jsx';
import ResponsiveImage from '../../components/public/ResponsiveImage.jsx';
import GoogleMapCard from '../../components/public/GoogleMapCard.jsx';
import MosqueSchemaJsonLd from '../../components/public/MosqueSchemaJsonLd.jsx';

const Home = () => {
  const layoutContext = useOutletContext();
  const hasSharedContext = Boolean(layoutContext);

  const fetchSettings = useCallback(({ signal }) => getSettings({ signal }), []);
  const fetchPrayers = useCallback(({ signal }) => getPrayerTimes({ signal }), []);
  const fetchLatestAnnouncements = useCallback(
    ({ signal }) => listAnnouncements({ page: 1, limit: 3 }, { signal }),
    []
  );
  const fetchUpcomingPrograms = useCallback(
    ({ signal }) =>
      listAnnouncements(
        { page: 1, limit: 3, upcoming: 'true', sort: 'eventDate' },
        { signal }
      ),
    []
  );

  const ownSettingsState = useFetch(fetchSettings, [], { enabled: !hasSharedContext });
  const ownPrayersState = useFetch(fetchPrayers, [], { enabled: !hasSharedContext });
  const announcementsState = useFetch(fetchLatestAnnouncements, []);
  const programsState = useFetch(fetchUpcomingPrograms, []);

  const settingsState = hasSharedContext
    ? {
        data: layoutContext.settings,
        loading: layoutContext.settingsLoading,
        error: layoutContext.settingsError,
        refetch: layoutContext.refetchSettings,
      }
    : ownSettingsState;

  const prayersState = hasSharedContext
    ? {
        data: layoutContext.prayerData,
        loading: layoutContext.prayerLoading,
        error: layoutContext.prayerError,
        refetch: layoutContext.refetchPrayers,
      }
    : ownPrayersState;

  const settings = settingsState.data;
  const prayerData = prayersState.data;
  const prayers = prayerData?.prayers || [];
  const nextPrayer = prayerData?.nextPrayer || null;
  const isFriday = Boolean(prayerData?.isFriday);

  const countdown = useCountdown(nextPrayer?.secondsUntil, prayersState.refetch);
  const nextLabel = nextPrayer ? getPrayerLabel(nextPrayer.name) : null;

  useSeo({
    title: 'Home',
    description:
      settings?.tagline ||
      settings?.welcomeMessage ||
      'Daily prayer timings, community announcements, and visitor information.',
    image: settings?.heroImageUrl || undefined,
  });

  const byName = new Map(prayers.map((p) => [p.name, p]));
  const todaysCompactPrayers = DAILY_PRAYER_ORDER.map((name) => {
    if (isFriday && name === PRAYERS.ZUHR && byName.has(PRAYERS.JUMMAH)) {
      return byName.get(PRAYERS.JUMMAH);
    }
    return byName.get(name);
  }).filter(Boolean);

  const announcements = announcementsState.data?.data || [];
  const upcomingPrograms = programsState.data?.data || [];
  const masjidName = settings?.name || 'MASJID AL-NOOR';
  const masjidArabic = settings?.arabicName || 'مسجد النور';
  const siteUrl = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div>
      <MosqueSchemaJsonLd settings={settings} url={siteUrl} />

      {/* 1. Full-viewport serene Hero */}
      <section
        aria-label="Masjid welcome banner"
        className="relative min-h-[100svh] flex flex-col justify-between overflow-hidden bg-primary-950 text-white pt-24 pb-10 sm:pt-28 sm:pb-12"
      >
        <ResponsiveImage
          src={settings?.heroImageUrl}
          fallbackSrc="/images/hero-default.svg"
          alt={`${masjidName} exterior sanctuary`}
          width={1600}
          height={900}
          priority
          className="hero-bg-motion absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Multi-stop dark emerald gradient ensuring AA/AAA contrast on all custom photos */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-primary-950 via-primary-950/70 to-primary-950/45"
        />

        <div className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 flex flex-col justify-center gap-8 sm:gap-10">
          <div className="max-w-3xl space-y-4 sm:space-y-5 hero-enter">
            <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.26em] text-accent-200">
              Welcome to
            </p>

            <div className="min-h-[46px] sm:min-h-[72px] flex items-center">
              <p
                className="inline-block font-arabic text-3xl sm:text-5xl text-accent-200 font-bold leading-[1.4]"
                dir="rtl"
                lang="ar"
              >
                {masjidArabic}
              </p>
            </div>

            <h1 className="font-display text-hero font-bold tracking-tight text-white break-words">
              {masjidName}
            </h1>

            <div className="min-h-[28px] sm:min-h-[32px]">
              {settings?.tagline && (
                <p className="text-base sm:text-xl text-primary-100/95 font-medium max-w-2xl leading-relaxed">
                  {settings.tagline}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button to="/prayer-times" size="lg">
                <Clock className="h-4 w-4" aria-hidden="true" />
                Prayer Times
              </Button>
              <Button
                to="/contact"
                variant="outline"
                size="lg"
                className="bg-white/10 text-white border-white/35 hover:bg-white/20 hover:text-white"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Visit Us
              </Button>
            </div>
          </div>

          {/* Bottom Next Prayer Glass Card (reserved height minimizes CLS) */}
          <div className="w-full min-h-[144px] sm:min-h-[118px] hero-enter">
            {prayersState.loading ? (
              <GlassCard tone="dark" padding="md" className="min-h-[118px]">
                <Skeleton lines={2} />
              </GlassCard>
            ) : prayersState.error ? (
              <GlassCard tone="dark" padding="sm" className="max-w-md">
                <p className="text-sm text-primary-100">
                  Live prayer countdown temporarily unavailable.{' '}
                  <Link to="/prayer-times" className="underline font-semibold text-accent-200">
                    Open timetable
                  </Link>
                </p>
              </GlassCard>
            ) : nextPrayer ? (
              <GlassCard
                tone="dark"
                padding="md"
                className="flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-[0.18em] text-accent-200">
                      Next Jamaat
                    </span>
                    {nextPrayer.isTomorrow && (
                      <Badge variant="warning">Tomorrow</Badge>
                    )}
                    {isFriday && !nextPrayer.isTomorrow && (
                      <Badge variant="primary">Friday</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <p className="font-display text-2xl sm:text-3xl font-bold text-white">
                      {nextLabel?.label}
                    </p>
                    {nextLabel?.arabic && (
                      <span
                        className="font-arabic text-2xl text-accent-200"
                        dir="rtl"
                        lang="ar"
                      >
                        {nextLabel.arabic}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-primary-100/90 tabular-nums">
                    Starts in{' '}
                    <span className="font-bold text-white text-base sm:text-lg">
                      {formatCountdown(countdown)}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-6 sm:gap-10 shrink-0">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-primary-200">
                      Azaan
                    </p>
                    <p className="text-lg sm:text-xl font-semibold text-white tabular-nums">
                      {formatTime12h(nextPrayer.azaanTime)}
                    </p>
                  </div>
                  <div className="border-l border-white/20 pl-6 sm:pl-10">
                    <p className="text-xs uppercase tracking-wider text-accent-200 font-semibold">
                      Jamaat
                    </p>
                    <p className="text-xl sm:text-2xl font-bold text-accent-200 tabular-nums">
                      {formatTime12h(nextPrayer.jamaatTime)}
                    </p>
                  </div>
                </div>
              </GlassCard>
            ) : null}
          </div>
        </div>

        <div className="relative z-10 flex justify-center pt-4">
          <a
            href="#todays-timings"
            aria-label="Scroll to today's prayer timings"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white/90 hover:bg-white/20 transition-colors"
          >
            <ChevronDown className="h-5 w-5" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* 2. Today's Timings Strip */}
      <section
        id="todays-timings"
        aria-labelledby="todays-timings-heading"
        className="relative py-12 sm:py-16 bg-surface border-b border-border overflow-hidden"
      >
        <PatternBackground tone="light" />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-700">
                Daily Schedule
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <h2
                  id="todays-timings-heading"
                  className="font-display text-2xl sm:text-3xl font-bold text-ink"
                >
                  Today&apos;s Timings
                </h2>
                {isFriday && <Badge variant="primary">Friday: Jumu&apos;ah</Badge>}
                {prayerData?.hijri && (
                  <Badge variant={prayerData.hijri.confirmed ? 'success' : 'warning'}>
                    {formatHijriDate(prayerData.hijri)}
                    {!prayerData.hijri.confirmed ? ' (Expected)' : ''}
                  </Badge>
                )}
              </div>
              {prayerData?.mode === 'AUTO' && prayerData?.calculationInfo?.verified ? (
                <p className="text-xs text-ink-muted">
                  Calculated using {prayerData.calculationInfo.methodName} method,{' '}
                  {prayerData.calculationInfo.schoolName} Asr • Verified by Imam
                </p>
              ) : (
                <p className="text-xs text-ink-muted">Times set by the masjid</p>
              )}
            </div>

            <Link
              to="/prayer-times"
              className="inline-flex items-center min-h-[44px] px-3 text-sm font-semibold text-primary-700 hover:text-primary-800 hover:underline"
            >
              Full prayer timetable →
            </Link>
          </div>

          {prayersState.loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <Card key={i}>
                  <Skeleton lines={3} />
                </Card>
              ))}
            </div>
          ) : prayersState.error ? (
            <Card padding="sm">
              <p className="text-sm text-ink-muted">
                Could not load today&apos;s timings right now.{' '}
                <button
                  type="button"
                  onClick={prayersState.refetch}
                  className="font-semibold text-primary-700 underline cursor-pointer"
                >
                  Try again
                </button>
              </p>
            </Card>
          ) : todaysCompactPrayers.length === 0 ? (
            <EmptyState
              title="No prayer schedule available"
              description="Prayer timings have not been configured yet."
            />
          ) : (
            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 md:grid md:grid-cols-5 md:overflow-visible md:pb-0">
              {todaysCompactPrayers.map((p) => {
                const info = getPrayerLabel(p.name);
                const isNext = nextPrayer?.name === p.name;
                return (
                  <Card
                    key={p.name}
                    padding="sm"
                    className={`min-w-[160px] shrink-0 snap-start md:min-w-0 transition-transform duration-200 hover:-translate-y-0.5 ${
                      isNext
                        ? 'border-primary-500 bg-primary-50/90 shadow-elevated'
                        : 'border-border bg-surface-card'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">{info.label}</p>
                        <p className="font-arabic text-base text-primary-800" dir="rtl" lang="ar">
                          {info.arabic}
                        </p>
                      </div>
                      {isNext && <Badge variant="primary">Next</Badge>}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-border/80 flex items-center justify-between text-xs">
                      <span className="text-ink-muted">Azaan</span>
                      <span className="font-medium text-ink tabular-nums">
                        {formatTime12h(p.azaanTime)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-sm">
                      <span className="text-primary-800 font-semibold text-xs">Jamaat</span>
                      <span className="font-bold text-primary-900 tabular-nums">
                        {formatTime12h(p.jamaatTime)}
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Phase 11 Notices, Ramadan & Eid compact banners + Islamic Tools quick links */}
          {prayerData?.notices?.length > 0 && (
            <div
              role="status"
              className="rounded-2xl border border-warning-200 bg-warning-50 px-4 py-2.5 text-sm text-warning-900"
            >
              <strong>Jamaat changed:</strong>{' '}
              {prayerData.notices.map((n) => getPrayerLabel(n.prayer).label).join(', ')}
            </div>
          )}

          {(prayerData?.ramadan?.withinWindow || prayerData?.specialToday) && (
            <div className="grid gap-3 md:grid-cols-2">
              {prayerData?.ramadan?.withinWindow && (
                <Card padding="sm" className="border-primary-200 bg-primary-50/70 flex items-center justify-between gap-3">
                  <div>
                    <Badge variant="primary">
                      {prayerData.ramadan.active
                        ? `Ramadan Day ${prayerData.ramadan.currentDay}`
                        : `Ramadan in ${prayerData.ramadan.daysToStart} day(s)`}
                    </Badge>
                    <p className="text-xs text-ink mt-1 tabular-nums">
                      Sehri {formatTime12h(prayerData.ramadan.sehriEnd)} • Iftar{' '}
                      {formatTime12h(prayerData.ramadan.iftar)}
                    </p>
                  </div>
                  <Button to="/ramadan" size="sm" variant="outline">
                    Ramadan
                  </Button>
                </Card>
              )}
              {prayerData?.specialToday && (
                <Card padding="sm" className="border-accent-300 bg-accent-50/80">
                  <Badge variant="accent">
                    {prayerData.specialToday.type === 'EID_FITR' ? 'Eid ul-Fitr' : 'Eid ul-Adha'}
                  </Badge>
                  <p className="text-xs text-ink mt-1 font-semibold tabular-nums">
                    {(prayerData.specialToday.sessions || [])
                      .map((s) => `${s.label}: ${formatTime12h(s.time)}`)
                      .join(' • ')}
                  </p>
                </Card>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="font-semibold uppercase tracking-wider text-ink-muted mr-1">
              Islamic Tools:
            </span>
            <Link to="/ramadan" className="rounded-lg border border-border bg-surface-card px-2.5 py-1 hover:bg-surface-muted font-medium">
              Ramadan Timetable
            </Link>
            <Link to="/hijri-calendar" className="rounded-lg border border-border bg-surface-card px-2.5 py-1 hover:bg-surface-muted font-medium">
              Hijri Calendar
            </Link>
            <Link to="/qibla" className="rounded-lg border border-border bg-surface-card px-2.5 py-1 hover:bg-surface-muted font-medium">
              Qibla Finder
            </Link>
            <Link to="/zakat" className="rounded-lg border border-border bg-surface-card px-2.5 py-1 hover:bg-surface-muted font-medium">
              Zakat Calculator
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Welcome Section */}
      <Section
        id="welcome-heading"
        className="bg-surface-card"
      >
        <div className="grid gap-10 lg:grid-cols-12 items-center">
          <RevealOnScroll className="lg:col-span-7 space-y-5">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-700">
              Our Sanctuary
            </p>
            <h2
              id="welcome-heading"
              className="font-display text-section-title font-bold tracking-tight text-ink"
            >
              A Peaceful House of Light &amp; Community
            </h2>
            <OrnamentDivider className="justify-start" />

            {settingsState.loading ? (
              <Skeleton lines={4} />
            ) : (
              <p className="text-base text-ink-muted leading-relaxed whitespace-pre-wrap">
                {settings?.welcomeMessage ||
                  'Welcome to our community masjid. Join us for daily prayers, peaceful reflection, and beneficial gatherings.'}
              </p>
            )}

            {(settings?.establishedYear || settings?.openingNote) && (
              <div className="flex flex-wrap gap-2 pt-1">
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

            <div className="pt-2">
              <Button to="/about" variant="outline">
                Learn more about us
              </Button>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={100} className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-md rounded-t-[7rem] rounded-b-3xl border-2 border-accent-300/70 bg-primary-950 overflow-hidden shadow-elevated">
              <ResponsiveImage
                src={settings?.photoUrl}
                fallbackSrc="/images/masjid-default.svg"
                alt={`Inside ${masjidName}`}
                width={900}
                height={720}
                className="w-full aspect-[5/4] object-cover"
              />
            </div>
          </RevealOnScroll>
        </div>
      </Section>

      {/* 4. Latest Announcements & Upcoming Programs */}
      <Section
        id="latest-announcements-heading"
        eyebrow="Community Noticeboard"
        title="Latest Announcements"
        subtitle="Stay informed with recent masjid notices, updates, and upcoming educational programs."
        actionTo="/announcements"
        actionLabel="All announcements"
        className="bg-surface border-y border-border"
      >
        {announcementsState.loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Card key={i}>
                <Skeleton lines={4} />
              </Card>
            ))}
          </div>
        ) : announcementsState.error ? (
          <Card padding="sm">
            <p className="text-sm text-ink-muted">
              Latest announcements are temporarily unavailable.{' '}
              <Link to="/announcements" className="font-semibold text-primary-700 underline">
                Open announcements page
              </Link>
            </p>
          </Card>
        ) : announcements.length === 0 ? (
          <EmptyState
            title="No announcements yet"
            description="Community notices and programs will appear here."
          />
        ) : (
          <RevealOnScroll>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {announcements.map((item) => (
                <li key={item._id}>
                  <Link
                    to={`/announcements/${item._id}`}
                    className="block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
                  >
                    <Card
                      className={`h-full flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated hover:border-primary-300 ${
                        item.isPinned ? 'border-accent-300 bg-accent-50/40' : ''
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <AnnouncementBadge category={item.category} />
                          {item.isPinned && <Badge variant="primary">Pinned</Badge>}
                        </div>
                        <h3 className="text-base font-bold text-ink line-clamp-2">
                          {item.title}
                        </h3>
                        <p className="text-sm text-ink-muted line-clamp-3">
                          {item.content}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-border text-xs text-ink-muted flex items-center justify-between gap-2">
                        <span>{item.author?.name || 'Masjid Admin'}</span>
                        <span>{formatDate(item.createdAt)}</span>
                      </div>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </RevealOnScroll>
        )}

        {upcomingPrograms.length > 0 && (
          <RevealOnScroll className="pt-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xl font-bold text-ink">
                Upcoming Programs
              </h3>
              <Link
                to="/announcements?upcoming=true"
                className="text-sm font-semibold text-primary-700 hover:underline"
              >
                View all programs →
              </Link>
            </div>

            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {upcomingPrograms.map((program) => (
                <li key={program._id}>
                  <Link
                    to={`/announcements/${program._id}`}
                    className="block h-full rounded-2xl"
                  >
                    <Card className="h-full border-primary-200 bg-primary-50/50 space-y-2 transition-all hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-elevated">
                      <div className="flex items-center justify-between gap-2">
                        <AnnouncementBadge category={program.category} />
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary-800">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatDate(program.eventDate)}
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-ink">{program.title}</h4>
                      <p className="text-xs text-ink-muted line-clamp-2">
                        {program.content}
                      </p>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </RevealOnScroll>
        )}
      </Section>

      {/* 5. Visit Us Teaser */}
      <Section id="visit-us-heading" className="bg-surface-card">
        <div className="grid gap-8 lg:grid-cols-12 items-center">
          <RevealOnScroll className="lg:col-span-5 space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-700">
              Plan Your Visit
            </p>
            <h2
              id="visit-us-heading"
              className="font-display text-section-title font-bold tracking-tight text-ink"
            >
              Visit {masjidName}
            </h2>
            <OrnamentDivider className="justify-start" />

            <ul className="space-y-3 text-sm pt-1">
              {settings?.address && (
                <li className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 text-primary-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-ink">Address</p>
                    <p className="text-ink-muted break-words">{settings.address}</p>
                  </div>
                </li>
              )}

              {settings?.phone && (
                <li className="flex items-start gap-2.5">
                  <Phone className="h-4 w-4 text-primary-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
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
            </ul>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button to="/contact">Get Directions</Button>
              <Button to="/prayer-times" variant="outline">
                Check Prayer Times
              </Button>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={100} className="lg:col-span-7">
            <GoogleMapCard
              title="Masjid Location"
              iframeTitle={`${masjidName} Location Map`}
              googleMapsUrl={settings?.googleMapsUrl}
            />
          </RevealOnScroll>
        </div>
      </Section>

      {/* 6. Final Calm Invitation Band */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-950 via-primary-900 to-primary-800 text-white py-14 sm:py-20">
        <PatternBackground tone="dark" />
        <RevealOnScroll className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-5">
          <p className="font-arabic text-3xl text-accent-200" dir="rtl" lang="ar">
            {masjidArabic}
          </p>
          <h2 className="font-display text-section-title font-bold text-white">
            Join Us for Daily Prayer &amp; Gathering
          </h2>
          <p className="text-sm sm:text-base text-primary-100/90 leading-relaxed">
            Whether you are visiting the neighborhood or part of our regular congregation,
            our doors are open for daily salah, Jumu&apos;ah, and peaceful reflection.
          </p>
          <OrnamentDivider tone="dark" />
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Button to="/prayer-times" size="lg">
              View Prayer Schedule
            </Button>
            <Button
              to="/announcements"
              variant="outline"
              size="lg"
              className="bg-white/10 text-white border-white/35 hover:bg-white/20 hover:text-white"
            >
              Read Notices
            </Button>
          </div>
        </RevealOnScroll>
      </section>
    </div>
  );
};

export default Home;
