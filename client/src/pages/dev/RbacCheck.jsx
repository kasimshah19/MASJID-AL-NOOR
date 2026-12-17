import { useState } from 'react';
import api from '../../api/axios.js';
import useAuth from '../../hooks/useAuth.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { PERMISSIONS, PERMISSION_VALUES, ROLES, ROLE_VALUES } from '../../config/permissions.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import RoleBadge from '../../components/ui/RoleBadge.jsx';
import Select from '../../components/ui/Select.jsx';

const VISUAL_MATRIX_REFERENCE = {
  [ROLES.ADMIN]: PERMISSION_VALUES,
  [ROLES.IMAM]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PROFILE_EDIT_OWN,
    PERMISSIONS.PRAYER_VIEW,
    PERMISSIONS.PRAYER_UPDATE,
    PERMISSIONS.ANNOUNCEMENT_CREATE,
    PERMISSIONS.ANNOUNCEMENT_EDIT_OWN,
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
    case 'prayerPatchInvalid':
    case 'prayerPutInvalid':
      return role === ROLES.IMAM || role === ROLES.ADMIN
        ? { status: 400, label: '400 (Authorized, invalid body rejected)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'announcementCreateInvalid':
      return role === ROLES.IMAM || role === ROLES.ADMIN
        ? { status: 400, label: '400 (Authorized, invalid body rejected)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'announcementDeleteMissing':
      return role === ROLES.ADMIN
        ? { status: 404, label: '404 (Authorized, ID not found)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'profilePatchInvalid':
      return { status: 400, label: '400 (Authenticated, invalid body rejected)' };
    case 'userCreateInvalid':
      return role === ROLES.ADMIN
        ? { status: 400, label: '400 (Authorized, invalid body rejected)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'userResetMissing':
      return role === ROLES.ADMIN
        ? { status: 404, label: '404 (Authorized, ID not found)' }
        : { status: 403, label: '403 (Forbidden)' };
    default:
      return { status: 200, label: '200' };
  }
};

const RbacCheck = () => {
  useDocumentTitle('Dev RBAC Check');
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
      method: 'GET',
      path: `/dev/rbac/permission/${selectedPermission}`,
    },
    {
      key: 'prayerPatchInvalid',
      label: 'Prayer Update PATCH (Safe Invalid Body)',
      method: 'PATCH',
      path: '/prayer-times/FAJR',
      data: { azaanTime: '05:45', jamaatTime: '05:15' },
    },
    {
      key: 'prayerPutInvalid',
      label: 'Prayer Bulk PUT (Safe Invalid Body)',
      method: 'PUT',
      path: '/prayer-times',
      data: { prayers: [] },
    },
    {
      key: 'announcementCreateInvalid',
      label: 'Announcement Create POST (Safe Invalid Body)',
      method: 'POST',
      path: '/announcements',
      data: { title: 'Hi', content: 'Short' },
    },
    {
      key: 'announcementDeleteMissing',
      label: 'Announcement Delete DELETE (Non-existent ID)',
      method: 'DELETE',
      path: '/announcements/000000000000000000000000',
    },
    {
      key: 'profilePatchInvalid',
      label: 'Profile PATCH (Safe Invalid Body)',
      method: 'PATCH',
      path: '/profile',
      data: { email: 'probe@example.com' },
    },
    {
      key: 'userCreateInvalid',
      label: 'User Create POST (Safe Invalid Body)',
      method: 'POST',
      path: '/users',
      data: { name: 'A' },
    },
    {
      key: 'userResetMissing',
      label: 'User Password Reset POST (Non-existent ID)',
      method: 'POST',
      path: '/users/000000000000000000000000/reset-password',
    },
  ];

  const runProbe = async (probe) => {
    setProbingKey(probe.key);
    const start = performance.now();
    const expected = getExpectedOutcome(probe.key, user?.role, selectedPermission);

    try {
      const response = await api.request({
        method: probe.method || 'GET',
        url: probe.path,
        data: probe.data,
        _skipAuthRedirect: true,
      });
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
      <PageHeader
        title="Dev RBAC Check"
        description="Inspect active permissions and probe backend authorization endpoints (dev only)."
      />

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Current Session</h2>
          {user?.role ? <RoleBadge role={user.role} /> : <Badge>GUEST</Badge>}
        </div>
        <p className="text-xs text-ink-muted">
          {user ? `${user.name} (${user.email})` : 'Not logged in — probes will expect 401.'}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {permissions.length === 0 ? (
            <span className="text-xs text-ink-muted">No permissions</span>
          ) : (
            permissions.map((p) => (
              <Badge key={p} variant="neutral" className="font-mono text-[11px]">
                {p}
              </Badge>
            ))
          )}
        </div>
      </Card>

      <Card className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-ink">
            Permission Matrix (Visual Reference)
          </h2>
          <p className="text-xs text-ink-muted">
            Visual copy of the backend matrix highlighting your current role column. Server
            enforcement is the real authority.
          </p>
        </div>

        <div tabIndex={0} role="region" aria-label="Permission matrix" className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <caption className="sr-only">Role permission matrix</caption>
            <thead className="bg-surface-muted border-b border-border">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold text-ink-muted">
                  Permission
                </th>
                {ROLE_VALUES.map((role) => (
                  <th
                    key={role}
                    scope="col"
                    className={`px-3 py-2 text-center font-semibold ${
                      user?.role === role
                        ? 'bg-primary-100 text-primary-900'
                        : 'text-ink-muted'
                    }`}
                  >
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {PERMISSION_VALUES.map((perm) => (
                <tr key={perm}>
                  <th scope="row" className="px-3 py-2 font-mono text-ink">
                    {perm}
                  </th>
                  {ROLE_VALUES.map((role) => {
                    const allowed = VISUAL_MATRIX_REFERENCE[role]?.includes(perm);
                    const isCurrentCol = user?.role === role;
                    return (
                      <td
                        key={role}
                        className={`px-3 py-2 text-center font-bold ${
                          isCurrentCol ? 'bg-primary-50/70' : ''
                        } ${allowed ? 'text-primary-700' : 'text-slate-400'}`}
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

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-ink">Backend RBAC Probes</h2>
          <div className="flex items-center gap-2">
            <label htmlFor="probe-perm-select" className="text-xs font-semibold text-ink">
              Dynamic permission:
            </label>
            <Select
              id="probe-perm-select"
              value={selectedPermission}
              onChange={(e) => setSelectedPermission(e.target.value)}
              className="w-auto min-h-[36px] font-mono text-xs"
            >
              {PERMISSION_VALUES.map((perm) => (
                <option key={perm} value={perm}>
                  {perm}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {probes.map((probe) => {
            const result = probeResults[probe.key];
            return (
              <Card key={probe.key} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-ink">{probe.label}</h3>
                    <p className="text-xs font-mono text-ink-muted">
                      {probe.method || 'GET'} /api{probe.path}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    loading={probingKey === probe.key}
                    onClick={() => runProbe(probe)}
                  >
                    {probingKey === probe.key ? 'Probing...' : 'Probe'}
                  </Button>
                </div>

                {result && (
                  <div className="space-y-2 pt-2 border-t border-border text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <Badge variant={result.pass ? 'success' : 'danger'}>
                        {result.pass ? 'PASS' : 'FAIL'}
                      </Badge>
                      <span>
                        HTTP: <strong className="text-ink">{result.status}</strong>
                      </span>
                      <span>
                        Time: <strong className="text-ink">{result.durationMs} ms</strong>
                      </span>
                      <span className="text-ink-muted">
                        Expected for my role: <strong>{result.expectedLabel}</strong>
                      </span>
                    </div>

                    <details className="rounded-lg border border-border bg-surface-muted p-2">
                      <summary className="cursor-pointer font-semibold text-ink">
                        Raw JSON
                      </summary>
                      <pre className="mt-2 max-h-40 overflow-auto text-[11px] text-ink">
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
