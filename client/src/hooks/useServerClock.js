import { useEffect, useMemo, useRef, useState } from 'react';

const formatPartsInZone = (epochMs, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    hourCycle: 'h23',
  }).formatToParts(new Date(epochMs));

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour24 = Number(map.hour);
  const minute = Number(map.minute);
  const second = Number(map.second);
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  return {
    dateISO: `${map.year}-${map.month}-${map.day}`,
    weekday: map.weekday,
    hour24,
    minute,
    second,
    formattedTime24h: `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    formattedTime12h: `${hour12}:${String(minute).padStart(2, '0')}`,
    secondsStr: String(second).padStart(2, '0'),
    period,
  };
};

/**
 * Tracks live masjid time strictly from server `serverTimeISO` + `performance.now()` deltas
 * (immune to incorrect TV or kiosk device clocks). Invokes `onMidnight` when local date rolls over.
 */
const useServerClock = (serverTimeISO, timeZone = 'Asia/Kolkata', { onMidnight } = {}) => {
  const parsedServerMs = serverTimeISO ? Date.parse(serverTimeISO) : Number.NaN;
  const baseServerMs = Number.isFinite(parsedServerMs) ? parsedServerMs : null;

  const [tickMs, setTickMs] = useState(baseServerMs ?? 0);
  const midnightRef = useRef(onMidnight);
  const lastDateRef = useRef('');

  useEffect(() => {
    midnightRef.current = onMidnight;
  }, [onMidnight]);

  useEffect(() => {
    if (baseServerMs === null) return undefined;

    const perfAnchor = performance.now();
    const initialDate = formatPartsInZone(baseServerMs, timeZone).dateISO;
    lastDateRef.current = initialDate;

    const update = () => {
      const currentMs = baseServerMs + (performance.now() - perfAnchor);
      setTickMs(currentMs);
      const curDate = formatPartsInZone(currentMs, timeZone).dateISO;
      if (lastDateRef.current && curDate !== lastDateRef.current) {
        lastDateRef.current = curDate;
        midnightRef.current?.();
      }
    };

    const intervalId = setInterval(update, 1000);
    return () => clearInterval(intervalId);
  }, [baseServerMs, timeZone]);

  return useMemo(() => {
    const activeMs = baseServerMs === null ? 0 : tickMs || baseServerMs;
    if (!activeMs) {
      return {
        ready: false,
        dateISO: '',
        weekday: '',
        hour24: 0,
        minute: 0,
        second: 0,
        formattedTime24h: '--:--',
        formattedTime12h: '--:--',
        secondsStr: '--',
        period: '',
      };
    }
    return {
      ready: true,
      ...formatPartsInZone(activeMs, timeZone),
    };
  }, [baseServerMs, tickMs, timeZone]);
};

export default useServerClock;
