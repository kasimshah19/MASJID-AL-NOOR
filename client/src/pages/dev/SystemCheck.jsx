import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Spinner from '../../components/ui/Spinner.jsx';

const CHECK_TARGETS = [
  { key: 'health', label: 'API Health', path: '/health' },
  { key: 'settings', label: 'Masjid Settings', path: '/settings' },
  { key: 'prayerTimes', label: 'Prayer Times', path: '/prayer-times' },
  { key: 'prayerSchedule', label: 'Resolved Schedule', path: '/prayer-times/schedule' },
  { key: 'ramadan', label: 'Ramadan Calendar', path: '/ramadan' },
  { key: 'hijriToday', label: 'Hijri Today', path: '/calendar/hijri/today' },
  { key: 'tvDisplay', label: 'Masjid TV Payload', path: '/display/tv' },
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
          badgeVariant: 'success',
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
          badgeVariant: isExpectedGuest ? 'neutral' : 'danger',
          status: err?.status ?? 'ERR',
          durationMs,
          payload: err,
        };
      }
    })
  );
};

const SystemCheck = () => {
  useDocumentTitle('Dev System Check');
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
      <PageHeader
        title="Dev System Check"
        description="Live endpoint diagnostics (development mode only)."
        actions={
          <Button onClick={handleRerun} loading={running} size="sm">
            {running ? 'Running checks...' : 'Run all checks again'}
          </Button>
        }
      />

      {healthResult?.pass && (
        <Card padding="sm" className="bg-primary-50 border-primary-200">
          <div className="flex flex-wrap gap-6 text-sm">
            <div>
              <span className="text-ink-muted">Uptime: </span>
              <span className="font-semibold text-ink">
                {healthResult.payload?.data?.uptime ?? '--'}s
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Database State: </span>
              <span className="font-semibold text-primary-800">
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
                  <h2 className="text-base font-bold text-ink">{item.label}</h2>
                  <p className="text-xs font-mono text-ink-muted">GET /api{item.path}</p>
                </div>

                <Badge variant={item.badgeVariant}>{item.badgeText}</Badge>
              </div>

              <div className="flex items-center gap-4 text-xs text-ink-muted">
                <span>
                  HTTP: <strong className="text-ink">{item.status}</strong>
                </span>
                <span>
                  Time: <strong className="text-ink">{item.durationMs} ms</strong>
                </span>
                {(item.payload?.data?.calcSource ||
                  item.payload?.data?.calculationInfo?.source ||
                  item.payload?.data?.today?.calcSource) && (
                  <span>
                    Source:{' '}
                    <strong className="text-ink">
                      {item.payload?.data?.calcSource ||
                        item.payload?.data?.calculationInfo?.source ||
                        item.payload?.data?.today?.calcSource}
                    </strong>
                  </span>
                )}
              </div>

              {item.key === 'prayerTimes' && item.pass && item.payload?.data && (
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-primary-200 bg-primary-50/70 p-2.5 text-xs">
                  <div>
                    <span className="text-ink-muted">Next Prayer: </span>
                    <strong className="text-primary-900">
                      {item.payload.data.nextPrayer?.name || '--'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-ink-muted">Time Zone: </span>
                    <strong className="text-ink">
                      {item.payload.data.timeZone || '--'}
                    </strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-ink-muted">Server Time: </span>
                    <strong className="font-mono text-ink">
                      {item.payload.data.serverTime || '--'}
                    </strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-ink-muted">Last Updated: </span>
                    <strong className="font-mono text-ink">
                      {item.payload.data.lastUpdatedAt || '--'}
                    </strong>
                  </div>
                </div>
              )}

              {item.key === 'announcements' && item.pass && (
                <div className="space-y-1.5 rounded-lg border border-primary-200 bg-primary-50/70 p-2.5 text-xs">
                  <div>
                    <span className="text-ink-muted">Total Count: </span>
                    <strong className="text-primary-900">
                      {item.payload?.pagination?.total ?? 0}
                    </strong>
                  </div>
                  <div>
                    <span className="text-ink-muted">First Item: </span>
                    <strong className="text-ink">
                      {item.payload?.data?.[0]?.title || 'None'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-ink-muted">Author Privacy: </span>
                    <strong className="text-primary-800">
                      {item.payload?.data?.every((a) => a.author?.email === undefined)
                        ? 'PASS (no author email exposed)'
                        : 'FAIL (author email leaked)'}
                    </strong>
                  </div>
                </div>
              )}

              <details className="rounded-lg border border-border bg-surface-muted p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-ink">
                  Raw JSON response
                </summary>
                <pre className="mt-2 max-h-56 overflow-auto text-[11px] text-ink">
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
