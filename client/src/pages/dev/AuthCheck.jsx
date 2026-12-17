import { useState } from 'react';
import api from '../../api/axios.js';
import useAuth from '../../hooks/useAuth.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';

const AuthCheck = () => {
  useDocumentTitle('Dev Auth Check');
  const { user, permissions, isAuthenticated, loading } = useAuth();
  const [meResult, setMeResult] = useState(null);
  const [checking, setChecking] = useState(false);

  const authStateLabel = loading
    ? 'loading'
    : isAuthenticated
    ? 'authenticated'
    : 'guest';

  const badgeVariant =
    authStateLabel === 'authenticated'
      ? 'success'
      : authStateLabel === 'loading'
      ? 'warning'
      : 'neutral';

  const handleCallMe = async () => {
    setChecking(true);
    const start = performance.now();
    try {
      const response = await api.get('/auth/me');
      setMeResult({
        status: response.status,
        durationMs: Math.round(performance.now() - start),
        payload: response.data,
      });
    } catch (err) {
      setMeResult({
        status: err?.status ?? 'ERR',
        durationMs: Math.round(performance.now() - start),
        payload: err,
      });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dev Auth Check"
        description="Inspect live httpOnly cookie authentication state (development mode only)."
      />

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-bold text-ink">Current Auth State</h2>
          <Badge variant={badgeVariant} className="uppercase">
            {authStateLabel}
          </Badge>
        </div>

        <pre className="rounded-lg border border-border bg-surface-muted p-3 text-xs overflow-auto text-ink">
          <code>{JSON.stringify({ user, permissions }, null, 2)}</code>
        </pre>
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">Live Endpoint Probe</h2>
            <p className="text-xs font-mono text-ink-muted">GET /api/auth/me</p>
          </div>
          <Button onClick={handleCallMe} loading={checking} size="sm">
            {checking ? 'Calling...' : 'Call GET /auth/me'}
          </Button>
        </div>

        {meResult && (
          <div className="space-y-2">
            <div className="flex gap-4 text-xs text-ink-muted">
              <span>
                HTTP: <strong className="text-ink">{meResult.status}</strong>
              </span>
              <span>
                Time: <strong className="text-ink">{meResult.durationMs} ms</strong>
              </span>
            </div>
            <pre className="rounded-lg border border-border bg-surface-muted p-3 text-xs overflow-auto text-ink">
              <code>{JSON.stringify(meResult.payload, null, 2)}</code>
            </pre>
          </div>
        )}
      </Card>

      <Card className="space-y-2 bg-surface-muted">
        <h2 className="text-sm font-bold text-ink">
          Testing Protected Routes Without a Cookie
        </h2>
        <p className="text-xs text-ink-muted leading-relaxed">
          JavaScript in the browser cannot manually strip or tamper with{' '}
          <code>httpOnly</code> cookies. To verify cookie-less or tampered-token{' '}
          <code>401</code> responses on <code>GET /api/auth/me</code>, use{' '}
          <code>server/requests/phase2.http</code> in VS Code REST Client or run{' '}
          <code>npm run test:auth</code> inside <code>server/</code>.
        </p>
      </Card>
    </div>
  );
};

export default AuthCheck;
