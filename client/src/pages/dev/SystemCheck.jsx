import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios.js';
import Card from '../../components/ui/Card.jsx';
import Spinner from '../../components/ui/Spinner.jsx';

const CHECK_TARGETS = [
  { key: 'health', label: 'API Health', path: '/health' },
  { key: 'settings', label: 'Masjid Settings', path: '/settings' },
  { key: 'prayerTimes', label: 'Prayer Times', path: '/prayer-times' },
  { key: 'announcements', label: 'Announcements', path: '/announcements?limit=3&page=1' },
  { key: 'authMe', label: 'Auth /me', path: '/auth/me', allowGuest401: true },
];

const executeChecks = async (signal) => {
  return Promise.all(
    CHECK_TARGETS.map(async (target) => {
      const start = performance.now();
      try {
        const response = await api.get(target.path, { signal });
        const durationMs = Math.round(performance.now() - start);
        return {
          ...target,
          pass: response.status >= 200 && response.status < 300,
          badgeText: 'PASS',
          badgeTone: 'pass',
          status: response.status,
          durationMs,
          payload: response.data,
        };
      } catch (err) {
        const durationMs = Math.round(performance.now() - start);
        const isExpectedGuest = target.allowGuest401 && err?.status === 401;

        return {
          ...target,
          pass: isExpectedGuest,
          badgeText: isExpectedGuest ? 'GUEST (expected 401)' : 'FAIL',
          badgeTone: isExpectedGuest ? 'guest' : 'fail',
          status: err?.status ?? 'ERR',
          durationMs,
          payload: err,
        };
      }
    })
  );
};

const BADGE_CLASSES = {
  pass: 'bg-emerald-100 text-emerald-800',
  guest: 'bg-slate-200 text-slate-800',
  fail: 'bg-rose-100 text-rose-800',
};

const SystemCheck = () => {
  const [results, setResults] = useState([]);
  const [running, setRunning] = useState(true);

  const handleRerun = useCallback(async () => {
    setRunning(true);
    const nextResults = await executeChecks();
    setResults(nextResults);
    setRunning(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    executeChecks(controller.signal).then((nextResults) => {
      if (isActive) {
        setResults(nextResults);
        setRunning(false);
      }
    });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, []);

  const healthResult = results.find((r) => r.key === 'health');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">Dev System Check</h1>
          <p className="text-sm text-slate-600">
            Live endpoint diagnostics (development mode only).
          </p>
        </div>

        <button
          type="button"
          onClick={handleRerun}
          disabled={running}
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
        >
          {running ? 'Running checks...' : 'Run all checks again'}
        </button>
      </div>

      {healthResult?.pass && (
        <Card className="bg-emerald-50 border-emerald-200 py-4">
          <div className="flex flex-wrap gap-6 text-sm">
            <div>
              <span className="text-slate-500">Uptime: </span>
              <span className="font-semibold text-slate-900">
                {healthResult.payload?.data?.uptime ?? '--'}s
              </span>
            </div>
            <div>
              <span className="text-slate-500">Database State: </span>
              <span className="font-semibold text-emerald-800">
                {healthResult.payload?.data?.db ?? 'unknown'}
              </span>
            </div>
          </div>
        </Card>
      )}

      {running && results.length === 0 ? (
        <Card>
          <Spinner label="Running endpoint checks..." />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {results.map((item) => (
            <Card key={item.key} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{item.label}</h2>
                  <p className="text-xs font-mono text-slate-500">GET /api{item.path}</p>
                </div>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    BADGE_CLASSES[item.badgeTone] || BADGE_CLASSES.fail
                  }`}
                >
                  {item.badgeText}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span>
                  HTTP: <strong className="text-slate-900">{item.status}</strong>
                </span>
                <span>
                  Time: <strong className="text-slate-900">{item.durationMs} ms</strong>
                </span>
              </div>

              <details className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-slate-700">
                  Raw JSON response
                </summary>
                <pre className="mt-2 max-h-56 overflow-auto text-[11px] text-slate-800">
                  <code>{JSON.stringify(item.payload, null, 2)}</code>
                </pre>
              </details>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default SystemCheck;
