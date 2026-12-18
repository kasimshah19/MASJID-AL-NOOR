import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Maximize2, Minimize2, WifiOff } from 'lucide-react';
import { getTvDisplay } from '../../api/display.api.js';
import { PRAYERS } from '../../config/permissions.js';
import useCountdown from '../../hooks/useCountdown.js';
import useFullscreen from '../../hooks/useFullscreen.js';
import useSeo from '../../hooks/useSeo.js';
import useServerClock from '../../hooks/useServerClock.js';
import useWakeLock from '../../hooks/useWakeLock.js';
import { formatDateLong } from '../../utils/formatDateLong.js';
import { formatCountdown, formatTime12h } from '../../utils/formatTime.js';
import { formatHijriDate } from '../../utils/hijriLabels.js';
import { getPrayerLabel } from '../../utils/prayerLabels.js';

const TV_PUBLIC_CACHE_KEY = 'masjid_tv_public_cache_v1';

const readCachedTvPayload = () => {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(TV_PUBLIC_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeCachedTvPayload = (data) => {
  if (typeof localStorage === 'undefined' || !data) return;
  try {
    localStorage.setItem(TV_PUBLIC_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
};

/**
 * Black-safe Masjid Digital Signage (/tv).
 * Features server-synchronized clock, ETag 304 polling with jitter, offline fallback cache,
 * Wake Lock, fullscreen + F hotkey, cursor auto-hide, burn-in micro-shift, and ?theme=light|dark & ?ticker=off.
 */
const MasjidTv = () => {
  const [searchParams] = useSearchParams();
  const isLightTheme = searchParams.get('theme') === 'light';
  const tickerDisabled = searchParams.get('ticker') === 'off';

  useSeo({
    title: 'Masjid Display',
    description: 'Live prayer times and masjid announcements display screen.',
    noindex: true,
  });

  const containerRef = useRef(null);
  const etagRef = useRef(null);

  const [tvData, setTvData] = useState(() => readCachedTvPayload());
  const [offlineSince, setOfflineSince] = useState(null);
  const [cursorIdle, setCursorIdle] = useState(false);
  const [burnShift, setBurnShift] = useState({ x: 0, y: 0 });
  const [tickerIdx, setTickerIdx] = useState(0);

  useWakeLock(true);
  const { supported: fullscreenSupported, isFullscreen, toggleFullscreen } =
    useFullscreen(containerRef, { enableFKey: true });

  const fetchTv = useCallback(async ({ signal } = {}) => {
    try {
      const res = await getTvDisplay({ etag: etagRef.current, signal });
      if (res.etag) etagRef.current = res.etag;
      if (!res.notModified && res.data) {
        setTvData(res.data);
        writeCachedTvPayload(res.data);
      }
      setOfflineSince(null);
    } catch (err) {
      if (err?.isCanceled) return;
      setOfflineSince((prev) => {
        if (prev) return prev;
        const now = new Date();
        return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      });
    }
  }, []);

  // Initial fetch + 60s polling with +-10s jitter (approx 15 req/15m, safe under 300/15m public limiter)
  useEffect(() => {
    const controller = new AbortController();
    fetchTv({ signal: controller.signal });

    let timerId = null;
    const scheduleNext = () => {
      const jitterMs = Math.floor((Math.random() * 20 - 10) * 1000);
      timerId = setTimeout(() => {
        fetchTv();
        scheduleNext();
      }, 60_000 + jitterMs);
    };
    scheduleNext();

    return () => {
      controller.abort();
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [fetchTv]);

  const timeZone = tvData?.timeZone || 'Asia/Kolkata';
  const clock = useServerClock(tvData?.serverTime, timeZone, {
    onMidnight: fetchTv,
  });

  const nextPrayer = tvData?.nextPrayer || null;
  const countdown = useCountdown(nextPrayer?.secondsUntil, fetchTv);

  // Daily 03:00 reload to keep browser memory clean over months of 24/7 uptime
  const hasLeftBootMinuteRef = useRef(false);
  useEffect(() => {
    if (!clock.ready) return;
    if (clock.hour24 !== 3 || clock.minute > 1) {
      hasLeftBootMinuteRef.current = true;
    } else if (hasLeftBootMinuteRef.current && clock.hour24 === 3 && clock.minute === 0) {
      window.location.reload();
    }
  }, [clock.ready, clock.hour24, clock.minute]);

  // Auto-hide cursor after 3 seconds of idle time
  useEffect(() => {
    let timer = setTimeout(() => setCursorIdle(true), 3000);
    const reset = () => {
      setCursorIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setCursorIdle(true), 3000);
    };
    window.addEventListener('mousemove', reset);
    window.addEventListener('touchstart', reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousemove', reset);
      window.removeEventListener('touchstart', reset);
    };
  }, []);

  // Gentle burn-in micro-shift (only when reduced motion is not preferred)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) return undefined;

    const shifts = [
      { x: 0, y: 0 },
      { x: 2, y: 1 },
      { x: -2, y: 2 },
      { x: 1, y: -2 },
    ];
    let step = 0;
    const id = setInterval(() => {
      step = (step + 1) % shifts.length;
      setBurnShift(shifts[step]);
    }, 90_000);
    return () => clearInterval(id);
  }, []);

  const announcements = useMemo(() => tvData?.announcements || [], [tvData?.announcements]);
  useEffect(() => {
    if (tickerDisabled || announcements.length <= 1) return undefined;
    const id = setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % announcements.length);
    }, 10_000);
    return () => clearInterval(id);
  }, [announcements.length, tickerDisabled]);

  const prayers = tvData?.today?.prayers || [];
  const isFriday = Boolean(tvData?.today?.isFriday);
  const jummahSessions = tvData?.today?.jummahSessions || [];
  const within10Min =
    nextPrayer &&
    typeof nextPrayer.secondsUntil === 'number' &&
    nextPrayer.secondsUntil > 0 &&
    nextPrayer.secondsUntil <= 600;

  const hijriStr = formatHijriDate(tvData?.hijri);
  const gregorianStr = tvData?.today?.date ? formatDateLong(tvData.today.date) : clock.dateISO;
  const activeAnnouncement = announcements[tickerIdx % Math.max(1, announcements.length)] || null;

  const themeBg = isLightTheme
    ? 'bg-stone-50 text-slate-900'
    : 'bg-[#050d0a] text-emerald-50';
  const cardCls = isLightTheme
    ? 'bg-white border-slate-200 shadow-sm'
    : 'bg-[#0a1a14] border-emerald-800/60';
  const mutedText = isLightTheme ? 'text-slate-600' : 'text-emerald-200/80';

  return (
    <div
      ref={containerRef}
      style={{
        transform: `translate3d(${burnShift.x}px, ${burnShift.y}px, 0)`,
      }}
      className={`h-dvh w-screen overflow-hidden flex flex-col justify-between p-[clamp(0.75rem,1.8vw,2rem)] gap-[clamp(0.5rem,1.2vw,1.25rem)] select-none transition-transform duration-1000 ${themeBg} ${
        cursorIdle ? 'cursor-none' : ''
      }`}
    >
      {/* Top Header: Masjid identity + Clock + Dates */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-700/30 pb-[clamp(0.5rem,1vw,1rem)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="font-display font-bold tracking-tight text-[clamp(1.35rem,2.6vw,3rem)] leading-tight">
              {tvData?.masjid?.name || 'MASJID AL-NOOR'}
            </h1>
            <span
              className="font-arabic text-[clamp(1.35rem,2.5vw,2.75rem)] text-amber-400"
              lang="ar"
              dir="rtl"
            >
              {tvData?.masjid?.arabicName || 'مسجد النور'}
            </span>
          </div>
          <p className={`text-[clamp(0.85rem,1.35vw,1.45rem)] font-medium mt-0.5 ${mutedText}`}>
            {gregorianStr}
            {hijriStr ? ` • ${hijriStr}` : ''}
            {tvData?.hijri && !tvData.hijri.confirmed ? ' (Expected)' : ''}
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {offlineSince && (
            <div
              role="status"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-[clamp(0.75rem,1vw,1rem)] font-semibold text-amber-300"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Offline since {offlineSince}</span>
            </div>
          )}

          <div className="text-right tabular-nums" aria-live="off">
            <div className="font-bold tracking-tight text-[clamp(2rem,4.5vw,5rem)] leading-none">
              {clock.formattedTime12h}
              <span className="text-[0.45em] font-semibold ml-1 text-amber-400">
                :{clock.secondsStr} {clock.period}
              </span>
            </div>
          </div>

          {fullscreenSupported && (
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title="Toggle fullscreen (F)"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-700/40 bg-emerald-900/30 hover:bg-emerald-800/50 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </header>

      {/* Main Content Grid: Next Prayer Countdown + Daily Prayer Timetable */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-[clamp(0.75rem,1.5vw,1.5rem)]">
        {/* Left Spotlight: Countdown, Sun, Ramadan/Eid, Silent Reminder */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-[clamp(0.5rem,1vw,1rem)] min-h-0">
          <div className={`rounded-2xl border p-[clamp(0.9rem,1.8vw,2rem)] flex-1 flex flex-col justify-center ${cardCls}`}>
            {nextPrayer ? (
              <div className="space-y-2">
                <p className="text-[clamp(0.8rem,1.1vw,1.25rem)] font-semibold uppercase tracking-widest text-amber-400">
                  {nextPrayer.isTomorrow ? 'Next Prayer (Tomorrow)' : 'Next Jamaat'}
                </p>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display font-bold text-[clamp(1.6rem,3vw,3.5rem)]">
                    {getPrayerLabel(nextPrayer.name).label} Jamaat in
                  </span>
                  <span
                    className="font-arabic text-[clamp(1.5rem,2.6vw,3rem)] text-amber-300"
                    lang="ar"
                    dir="rtl"
                  >
                    {getPrayerLabel(nextPrayer.name).arabic}
                  </span>
                </div>
                <p className="font-bold tabular-nums tracking-wider text-[clamp(2.4rem,5vw,5.75rem)] leading-none text-emerald-300">
                  {formatCountdown(countdown)}
                </p>
                <p className={`text-[clamp(0.85rem,1.25vw,1.35rem)] pt-1 ${mutedText}`}>
                  Azaan {formatTime12h(nextPrayer.azaanTime)} • Jamaat{' '}
                  {formatTime12h(nextPrayer.jamaatTime)}
                </p>
              </div>
            ) : (
              <p className="text-xl font-medium">Loading prayer schedule...</p>
            )}
          </div>

          {/* Static Calm Mobile Reminder when within 10 minutes */}
          {within10Min && (
            <div className="rounded-2xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-center text-[clamp(0.95rem,1.4vw,1.5rem)] font-semibold text-amber-200">
              Please switch off your mobile phones
            </div>
          )}

          {/* Ramadan or Eid Panel + Sun Info */}
          <div className="grid grid-cols-2 gap-[clamp(0.5rem,1vw,1rem)]">
            <div className={`rounded-2xl border p-[clamp(0.6rem,1.2vw,1.25rem)] ${cardCls}`}>
              <p className={`text-[clamp(0.7rem,0.95vw,1rem)] uppercase tracking-wider font-semibold ${mutedText}`}>
                Sunrise / Sunset
              </p>
              <p className="text-[clamp(1rem,1.6vw,1.8rem)] font-bold tabular-nums mt-1">
                {tvData?.today?.sunrise ? formatTime12h(tvData.today.sunrise) : '--:--'} /{' '}
                {tvData?.today?.sunset ? formatTime12h(tvData.today.sunset) : '--:--'}
              </p>
            </div>

            {tvData?.eid ? (
              <div className={`rounded-2xl border p-[clamp(0.6rem,1.2vw,1.25rem)] border-amber-400/50 ${cardCls}`}>
                <p className="text-[clamp(0.7rem,0.95vw,1rem)] uppercase tracking-wider font-semibold text-amber-400">
                  {tvData.eid.type === 'EID_FITR' ? 'Eid ul-Fitr' : 'Eid ul-Adha'}
                </p>
                <p className="text-[clamp(0.95rem,1.4vw,1.5rem)] font-bold tabular-nums mt-1">
                  {(tvData.eid.sessions || [])
                    .slice(0, 2)
                    .map((s) => formatTime12h(s.time))
                    .join(' • ')}
                </p>
              </div>
            ) : tvData?.ramadan ? (
              <div className={`rounded-2xl border p-[clamp(0.6rem,1.2vw,1.25rem)] border-amber-400/50 ${cardCls}`}>
                <p className="text-[clamp(0.7rem,0.95vw,1rem)] uppercase tracking-wider font-semibold text-amber-400">
                  Sehri / Iftar
                </p>
                <p className="text-[clamp(1rem,1.55vw,1.7rem)] font-bold tabular-nums mt-1">
                  {formatTime12h(tvData.ramadan.sehriEnd)} /{' '}
                  {formatTime12h(tvData.ramadan.iftar)}
                </p>
              </div>
            ) : (
              <div className={`rounded-2xl border p-[clamp(0.6rem,1.2vw,1.25rem)] ${cardCls}`}>
                <p className={`text-[clamp(0.7rem,0.95vw,1rem)] uppercase tracking-wider font-semibold ${mutedText}`}>
                  Schedule Mode
                </p>
                <p className="text-[clamp(0.95rem,1.35vw,1.5rem)] font-semibold mt-1">
                  {tvData?.calculationInfo?.verified && tvData?.today?.mode === 'AUTO'
                    ? 'Imam Verified'
                    : 'Set by Masjid'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Timetable Rows */}
        <div className={`lg:col-span-7 rounded-2xl border p-[clamp(0.75rem,1.5vw,1.5rem)] flex flex-col justify-between min-h-0 ${cardCls}`}>
          <div className="grid grid-cols-12 text-[clamp(0.75rem,1.05vw,1.15rem)] font-semibold uppercase tracking-wider pb-2 border-b border-emerald-700/30">
            <span className="col-span-5">Prayer</span>
            <span className="col-span-3 text-right">Azaan</span>
            <span className="col-span-4 text-right">Jamaat</span>
          </div>

          <div className="flex-1 flex flex-col justify-evenly divide-y divide-emerald-700/20">
            {prayers.map((prayer) => {
              const info = getPrayerLabel(prayer.name);
              const isNext = nextPrayer?.name === prayer.name;
              const isJummah = prayer.name === PRAYERS.JUMMAH;

              return (
                <div
                  key={prayer.name}
                  className={`grid grid-cols-12 items-center py-[clamp(0.35rem,0.9vw,0.9rem)] px-2 rounded-xl ${
                    isNext
                      ? isLightTheme
                        ? 'bg-emerald-50 ring-2 ring-emerald-600'
                        : 'bg-emerald-800/45 ring-2 ring-amber-400/70'
                      : ''
                  }`}
                >
                  <div className="col-span-5 flex items-baseline gap-2.5 min-w-0">
                    <span className="font-bold text-[clamp(1.1rem,2vw,2.2rem)] truncate">
                      {info.label}
                    </span>
                    <span
                      className="font-arabic text-[clamp(1.1rem,1.8vw,2rem)] text-amber-400 shrink-0"
                      lang="ar"
                      dir="rtl"
                    >
                      {info.arabic}
                    </span>
                  </div>
                  <div className="col-span-3 text-right tabular-nums font-medium text-[clamp(1.05rem,1.8vw,2rem)]">
                    {formatTime12h(prayer.azaanTime)}
                  </div>
                  <div className="col-span-4 text-right tabular-nums font-bold text-[clamp(1.15rem,2.1vw,2.4rem)] text-emerald-300">
                    {formatTime12h(prayer.jamaatTime)}
                    {isJummah && prayer.khutbahTime ? (
                      <span className={`block text-[0.55em] font-normal ${mutedText}`}>
                        Khutbah {formatTime12h(prayer.khutbahTime)}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {isFriday && jummahSessions.length > 1 && (
            <div className={`pt-2 border-t border-emerald-700/30 text-[clamp(0.75rem,1vw,1.1rem)] flex flex-wrap gap-4 ${mutedText}`}>
              {jummahSessions.slice(1).map((s, idx) => (
                <span key={idx}>
                  {s.label}: Khutbah {formatTime12h(s.khutbahTime)} • Jamaat{' '}
                  {formatTime12h(s.jamaatTime)}
                </span>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Bottom Notices & Announcement Ticker */}
      <footer className="border-t border-emerald-700/30 pt-[clamp(0.4rem,0.9vw,0.85rem)] flex flex-wrap items-center justify-between gap-3">
        {tvData?.notices?.length > 0 ? (
          <div className="rounded-lg bg-amber-500/20 border border-amber-400/50 px-3 py-1 text-[clamp(0.8rem,1.15vw,1.25rem)] font-semibold text-amber-200">
            Jamaat time changed:{' '}
            {tvData.notices.map((n) => getPrayerLabel(n.prayer).label).join(', ')}
          </div>
        ) : null}

        {!tickerDisabled && activeAnnouncement && (
          <div className="flex-1 min-w-0 truncate text-[clamp(0.85rem,1.2vw,1.35rem)]">
            <span className="font-bold text-amber-400 mr-2">
              [{activeAnnouncement.category}] {activeAnnouncement.title}:
            </span>
            <span className={mutedText}>{activeAnnouncement.excerpt}</span>
          </div>
        )}
      </footer>
    </div>
  );
};

export default MasjidTv;
