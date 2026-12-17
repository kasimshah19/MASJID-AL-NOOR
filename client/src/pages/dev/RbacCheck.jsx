import { useState } from 'react';
import api from '../../api/axios.js';
import useAuth from '../../hooks/useAuth.js';
import { PERMISSIONS, PERMISSION_VALUES, ROLES, ROLE_VALUES } from '../../config/permissions.js';
import Card from '../../components/ui/Card.jsx';

// Visual reference copy of the backend permission matrix (server/src/config/permissions.js is the source of truth)
const VISUAL_MATRIX_REFERENCE = {
  [ROLES.ADMIN]: PERMISSION_VALUES,
  [ROLES.IMAM]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PROFILE_EDIT_OWN,
    PERMISSIONS.PRAYER_VIEW,
    PERMISSIONS.PRAYER_UPDATE,
    PERMISSIONS.ANNOUNCEMENT_CREATE,
  ],
  [ROLES.MEMBER]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PROFILE_EDIT_OWN,
    PERMISSIONS.PRAYER_VIEW,
  ],
};

const getExpectedOutcome = (probeKey, role, permissionParam) => {
  if (!role) {
    return { status: 401, label: '401 (Guest)' };
  }

  switch (probeKey) {
    case 'authenticated':
      return { status: 200, label: '200 (Allowed)' };
    case 'imamOrAdmin':
      return role === ROLES.IMAM || role === ROLES.ADMIN
        ? { status: 200, label: '200 (Allowed)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'adminOnly':
      return role === ROLES.ADMIN
        ? { status: 200, label: '200 (Allowed)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'permission': {
      const expectedAllowed = Boolean(
        VISUAL_MATRIX_REFERENCE[role]?.includes(permissionParam)
      );
      return {
        status: 200,
        allowed: expectedAllowed,
        label: `200 (allowed: ${expectedAllowed})`,
      };
    }
    default:
      return { status: 200, label: '200' };
  }
};

/**
 * Development-only RBAC Matrix & Endpoint Probe page (/dev/rbac).
 */
const RbacCheck = () => {
  const { user, permissions } = useAuth();
  const [selectedPermission, setSelectedPermission] = useState(PERMISSIONS.PRAYER_UPDATE);
  const [probeResults, setProbeResults] = useState({});
  const [probingKey, setProbingKey] = useState(null);

  const probes = [
    {
      key: 'authenticated',
      label: 'Authenticated Only',
      path: '/dev/rbac/authenticated',
    },
    {
      key: 'imamOrAdmin',
      label: 'Imam or Admin',
      path: '/dev/rbac/imam-or-admin',
    },
    {
      key: 'adminOnly',
      label: 'Admin Only',
      path: '/dev/rbac/admin-only',
    },
    {
      key: 'permission',
      label: `Dynamic Permission (${selectedPermission})`,
      path: `/dev/rbac/permission/${selectedPermission}`,
    },
  ];

  const runProbe = async (probe) => {
    setProbingKey(probe.key);
    const start = performance.now();
    const expected = getExpectedOutcome(probe.key, user?.role, selectedPermission);

    try {
      const response = await api.get(probe.path);
      const durationMs = Math.round(performance.now() - start);
      const matchesAllowed =
        expected.allowed === undefined ||
        response.data?.data?.allowed === expected.allowed;

      setProbeResults((prev) => ({
        ...prev,
        [probe.key]: {
          status: response.status,
          durationMs,
          payload: response.data,
          expectedLabel: expected.label,
          pass: response.status === expected.status && matchesAllowed,
        },
      }));
    } catch (err) {
      const durationMs = Math.round(performance.now() - start);
      setProbeResults((prev) => ({
        ...prev,
        [probe.key]: {
          status: err?.status ?? 'ERR',
          durationMs,
          payload: err,
          expectedLabel: expected.label,
          pass: err?.status === expected.status,
        },
      }));
    } finally {
      setProbingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">Dev RBAC Check</h1>
        <p className="text-sm text-slate-600">
          Inspect active permissions and probe backend authorization endpoints (dev only).
        </p>
      </div>

      {/* Current User & Permissions */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Current Session</h2>
          <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800">
            {user?.role || 'GUEST'}
          </span>
        </div>
        <p className="text-xs text-slate-600">
          {user ? `${user.name} (${user.email})` : 'Not logged in — probes will expect 401.'}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {permissions.length === 0 ? (
            <span className="text-xs text-slate-500">No permissions</span>
          ) : (
            permissions.map((p) => (
              <span
                key={p}
                className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-800"
              >
                {p}
              </span>
            ))
          )}
        </div>
      </Card>

      {/* Visual Matrix Reference */}
      <Card className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Permission Matrix (Visual Reference)
          </h2>
          <p className="text-xs text-slate-500">
            Visual copy of the backend matrix highlighting your current role column. Server
            enforcement is the real authority.
          </p>
        </div>

        <div tabIndex={0} role="region" aria-label="Permission matrix" className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <caption className="sr-only">Role permission matrix</caption>
            <thead className="bg-slate-100 border-b border-slate-200">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold text-slate-700">
                  Permission
                </th>
                {ROLE_VALUES.map((role) => (
                  <th
                    key={role}
                    scope="col"
                    className={`px-3 py-2 text-center font-semibold ${
                      user?.role === role
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'text-slate-700'
                    }`}
                  >
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {PERMISSION_VALUES.map((perm) => (
                <tr key={perm}>
                  <th scope="row" className="px-3 py-2 font-mono text-slate-800">
                    {perm}
                  </th>
                  {ROLE_VALUES.map((role) => {
                    const allowed = VISUAL_MATRIX_REFERENCE[role]?.includes(perm);
                    const isCurrentCol = user?.role === role;
                    return (
                      <td
                        key={role}
                        className={`px-3 py-2 text-center font-bold ${
                          isCurrentCol ? 'bg-emerald-50/70' : ''
                        } ${allowed ? 'text-emerald-700' : 'text-slate-400'}`}
                      >
                        {allowed ? '✓' : '✗'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Endpoint Probes */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">Backend RBAC Probes</h2>
          <div className="flex items-center gap-2">
            <label htmlFor="probe-perm-select" className="text-xs font-semibold text-slate-700">
              Dynamic permission:
            </label>
            <select
              id="probe-perm-select"
              value={selectedPermission}
              onChange={(e) => setSelectedPermission(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono text-slate-800"
            >
              {PERMISSION_VALUES.map((perm) => (
                <option key={perm} value={perm}>
                  {perm}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {probes.map((probe) => {
            const result = probeResults[probe.key];
            return (
              <Card key={probe.key} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{probe.label}</h3>
                    <p className="text-xs font-mono text-slate-500">GET /api{probe.path}</p>
                  </div>
                  <button
                    type="button"
                    disabled={probingKey === probe.key}
                    onClick={() => runProbe(probe)}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                  >
                    {probingKey === probe.key ? 'Probing...' : 'Probe'}
                  </button>
                </div>

                {result && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-bold ${
                          result.pass
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {result.pass ? 'PASS' : 'FAIL'}
                      </span>
                      <span>
                        HTTP: <strong>{result.status}</strong>
                      </span>
                      <span>
                        Time: <strong>{result.durationMs} ms</strong>
                      </span>
                      <span className="text-slate-500">
                        Expected for my role: <strong>{result.expectedLabel}</strong>
                      </span>
                    </div>

                    <details className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                      <summary className="cursor-pointer font-semibold text-slate-700">
                        Raw JSON
                      </summary>
                      <pre className="mt-2 max-h-40 overflow-auto text-[11px] text-slate-800">
                        <code>{JSON.stringify(result.payload, null, 2)}</code>
                      </pre>
                    </details>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default RbacCheck;
