import { useState } from 'react';
import api from '../../api/axios.js';
import useAuth from '../../hooks/useAuth.js';
import Card from '../../components/ui/Card.jsx';

/**
 * Development-only diagnostics page for Phase 2 httpOnly cookie authentication.
 */
const AuthCheck = () => {
  const { user, isAuthenticated, loading } = useAuth();
  const [meResult, setMeResult] = useState(null);
  const [checking, setChecking] = useState(false);

  const authStateLabel = loading
    ? 'loading'
    : isAuthenticated
    ? 'authenticated'
    : 'guest';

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
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">Dev Auth Check</h1>
        <p className="text-sm text-slate-600">
          Inspect live httpOnly cookie authentication state (development mode only).
        </p>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-bold text-slate-900">Current Auth State</h2>
          <span
            className={`rounded-full px-3 py-0.5 text-xs font-bold uppercase ${
              authStateLabel === 'authenticated'
                ? 'bg-emerald-100 text-emerald-800'
                : authStateLabel === 'loading'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-slate-200 text-slate-800'
            }`}
          >
            {authStateLabel}
          </span>
        </div>

        <pre className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs overflow-auto text-slate-800">
          <code>{JSON.stringify(user, null, 2)}</code>
        </pre>
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Live Endpoint Probe</h2>
            <p className="text-xs font-mono text-slate-500">GET /api/auth/me</p>
          </div>
          <button
            type="button"
            onClick={handleCallMe}
            disabled={checking}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
          >
            {checking ? 'Calling...' : 'Call GET /auth/me'}
          </button>
        </div>

        {meResult && (
          <div className="space-y-2">
            <div className="flex gap-4 text-xs text-slate-600">
              <span>
                HTTP: <strong className="text-slate-900">{meResult.status}</strong>
              </span>
              <span>
                Time: <strong className="text-slate-900">{meResult.durationMs} ms</strong>
              </span>
            </div>
            <pre className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs overflow-auto text-slate-800">
              <code>{JSON.stringify(meResult.payload, null, 2)}</code>
            </pre>
          </div>
        )}
      </Card>

      <Card className="space-y-2 bg-slate-50">
        <h2 className="text-sm font-bold text-slate-900">
          Testing Protected Routes Without a Cookie
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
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
