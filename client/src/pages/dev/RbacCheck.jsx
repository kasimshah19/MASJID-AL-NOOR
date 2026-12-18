import { useCallback, useState } from 'react';
import api from '../../api/axios.js';
import { getRoles } from '../../api/roles.api.js';
import useAuth from '../../hooks/useAuth.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import {
  PERMISSIONS,
  PERMISSION_VALUES,
  ROLES,
  extractUserRoles,
} from '../../config/permissions.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import RoleBadges from '../../components/ui/RoleBadges.jsx';
import Select from '../../components/ui/Select.jsx';

const MISSING_ID = '000000000000000000000000';

const getExpectedOutcome = (probeKey, user, permissions, permissionParam) => {
  if (!user) {
    return { status: 401, label: '401 (Guest)' };
  }

  const roles = extractUserRoles(user);
  const permSet = new Set(permissions || []);

  switch (probeKey) {
    case 'authenticated':
      return { status: 200, label: '200 (Allowed)' };
    case 'imamOrAdmin':
      return roles.includes(ROLES.IMAM) || roles.includes(ROLES.ADMIN)
        ? { status: 200, label: '200 (Allowed)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'adminOnly':
      return roles.includes(ROLES.ADMIN)
        ? { status: 200, label: '200 (Allowed)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'permission': {
      const expectedAllowed = permSet.has(permissionParam);
      return {
        status: 200,
        allowed: expectedAllowed,
        label: `200 (allowed: ${expectedAllowed})`,
      };
    }
    case 'prayerPatchInvalid':
    case 'prayerPutInvalid':
      return permSet.has(PERMISSIONS.PRAYERS_UPDATE)
        ? { status: 400, label: '400 (Authorized, invalid body)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'announcementCreateInvalid':
      return permSet.has(PERMISSIONS.ANNOUNCEMENTS_CREATE)
        ? { status: 400, label: '400 (Authorized, invalid body)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'announcementDeleteMissing':
      return permSet.has(PERMISSIONS.ANNOUNCEMENTS_DELETE_ANY)
        ? { status: 404, label: '404 (Authorized, ID missing)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'announcementRestoreMissing':
      return permSet.has(PERMISSIONS.ANNOUNCEMENTS_RESTORE)
        ? { status: 404, label: '404 (Authorized, ID missing)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'profilePatchInvalid':
      return permSet.has(PERMISSIONS.PROFILE_UPDATE_OWN)
        ? { status: 400, label: '400 (Authorized, invalid body)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'userCreateInvalid':
      return permSet.has(PERMISSIONS.USERS_CREATE) &&
        permSet.has(PERMISSIONS.USERS_ASSIGN_ROLES)
        ? { status: 400, label: '400 (Authorized, invalid body)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'userResetMissing':
      return permSet.has(PERMISSIONS.USERS_RESET_PASSWORD)
        ? { status: 404, label: '404 (Authorized, ID missing)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'userRolesInvalid':
      return permSet.has(PERMISSIONS.USERS_ASSIGN_ROLES)
        ? { status: 400, label: '400 (Authorized, invalid body)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'rolesList':
      return permSet.has(PERMISSIONS.ROLES_READ)
        ? { status: 200, label: '200 (Allowed)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'auditLogsList':
      return permSet.has(PERMISSIONS.AUDIT_LOGS_READ)
        ? { status: 200, label: '200 (Allowed)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'prayerSettingsGet':
      return permSet.has(PERMISSIONS.PRAYERS_CONFIGURE)
        ? { status: 200, label: '200 (Allowed)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'prayerSettingsPatchInvalid':
    case 'prayerSettingsModeInvalid':
      return permSet.has(PERMISSIONS.PRAYERS_CONFIGURE)
        ? { status: 400, label: '400 (Authorized, invalid body)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'prayerSettingsVerifyInvalid':
      return permSet.has(PERMISSIONS.PRAYERS_VERIFY)
        ? { status: 400, label: '400 (Authorized, invalid body)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'prayerOverridePostInvalid':
      return permSet.has(PERMISSIONS.PRAYERS_UPDATE)
        ? { status: 400, label: '400 (Authorized, invalid body)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'calendarConfirmationsList':
      return permSet.has(PERMISSIONS.CALENDAR_CONFIRM_DATES)
        ? { status: 200, label: '200 (Allowed)' }
        : { status: 403, label: '403 (Forbidden)' };
    case 'specialTimingsAdminList':
      return permSet.has(PERMISSIONS.SPECIAL_TIMINGS_MANAGE)
        ? { status: 200, label: '200 (Allowed)' }
        : { status: 403, label: '403 (Forbidden)' };
    default:
      return { status: 200, label: '200' };
  }
};

const RbacCheck = () => {
  useDocumentTitle('Dev RBAC Check');
  const { user, permissions, hasPermission } = useAuth();
  const [selectedPermission, setSelectedPermission] = useState(
    PERMISSIONS.PRAYERS_UPDATE
  );
  const [probeResults, setProbeResults] = useState({});
  const [probingKey, setProbingKey] = useState(null);

  const canReadRoles = hasPermission(PERMISSIONS.ROLES_READ);
  const fetchRoles = useCallback(
    ({ signal }) =>
      canReadRoles ? getRoles({ signal }) : Promise.resolve(null),
    [canReadRoles]
  );
  const { data: liveRoles } = useFetch(fetchRoles, [canReadRoles]);

  const userRoles = extractUserRoles(user);

  const probes = [
    { key: 'authenticated', label: 'Authenticated Only', path: '/dev/rbac/authenticated' },
    { key: 'imamOrAdmin', label: 'Imam or Admin', path: '/dev/rbac/imam-or-admin' },
    { key: 'adminOnly', label: 'Admin Only', path: '/dev/rbac/admin-only' },
    {
      key: 'permission',
      label: `Dynamic Permission (${selectedPermission})`,
      method: 'GET',
      path: `/dev/rbac/permission/${selectedPermission}`,
    },
    {
      key: 'prayerPatchInvalid',
      label: 'Prayer Update PATCH (Invalid Body)',
      method: 'PATCH',
      path: '/prayer-times/FAJR',
      data: { azaanTime: '05:45', jamaatTime: '05:15' },
    },
    {
      key: 'prayerPutInvalid',
      label: 'Prayer Bulk PUT (Invalid Body)',
      method: 'PUT',
      path: '/prayer-times',
      data: { prayers: [] },
    },
    {
      key: 'announcementCreateInvalid',
      label: 'Announcement Create POST (Invalid Body)',
      method: 'POST',
      path: '/announcements',
      data: { title: 'Hi', content: 'Short' },
    },
    {
      key: 'announcementDeleteMissing',
      label: 'Announcement Delete DELETE (Missing ID)',
      method: 'DELETE',
      path: `/announcements/${MISSING_ID}`,
    },
    {
      key: 'announcementRestoreMissing',
      label: 'Announcement Restore POST (Missing ID)',
      method: 'POST',
      path: `/announcements/${MISSING_ID}/restore`,
    },
    {
      key: 'profilePatchInvalid',
      label: 'Profile PATCH (Invalid Body)',
      method: 'PATCH',
      path: '/profile',
      data: { email: 'probe@example.com' },
    },
    {
      key: 'userCreateInvalid',
      label: 'User Create POST (Invalid Body)',
      method: 'POST',
      path: '/users',
      data: { name: 'A' },
    },
    {
      key: 'userRolesInvalid',
      label: 'User Assign Roles PUT (Invalid Body)',
      method: 'PUT',
      path: `/users/${MISSING_ID}/roles`,
      data: { roles: 'INVALID' },
    },
    {
      key: 'userResetMissing',
      label: 'User Password Reset POST (Missing ID)',
      method: 'POST',
      path: `/users/${MISSING_ID}/reset-password`,
    },
    {
      key: 'rolesList',
      label: 'Roles Matrix GET (/api/roles)',
      method: 'GET',
      path: '/roles',
    },
    {
      key: 'auditLogsList',
      label: 'Audit Logs GET (/api/audit-logs)',
      method: 'GET',
      path: '/audit-logs',
    },
    {
      key: 'prayerSettingsGet',
      label: 'Prayer Settings GET (/api/prayer-settings)',
      method: 'GET',
      path: '/prayer-settings',
    },
    {
      key: 'prayerSettingsPatchInvalid',
      label: 'Prayer Settings PATCH (Invalid Body)',
      method: 'PATCH',
      path: '/prayer-settings',
      data: { calcMethod: 99 },
    },
    {
      key: 'prayerSettingsVerifyInvalid',
      label: 'Prayer Settings Verify POST (Invalid Body)',
      method: 'POST',
      path: '/prayer-settings/verify',
      data: { unexpected: true },
    },
    {
      key: 'prayerSettingsModeInvalid',
      label: 'Prayer Mode PATCH (Invalid Body)',
      method: 'PATCH',
      path: '/prayer-settings/mode',
      data: { mode: 'INVALID' },
    },
    {
      key: 'prayerOverridePostInvalid',
      label: 'Prayer Override POST (Invalid Body)',
      method: 'POST',
      path: '/prayer-overrides',
      data: { prayer: 'FAJR' },
    },
    {
      key: 'calendarConfirmationsList',
      label: 'Calendar Confirmations GET (/api/calendar/confirmations)',
      method: 'GET',
      path: '/calendar/confirmations',
    },
    {
      key: 'specialTimingsAdminList',
      label: 'Special Timings Admin GET (/api/special-timings/admin)',
      method: 'GET',
      path: '/special-timings/admin',
    },
  ];

  const runProbe = async (probe) => {
    setProbingKey(probe.key);
    const start = performance.now();
    const expected = getExpectedOutcome(
      probe.key,
      user,
      permissions,
      selectedPermission
    );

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
        description="Inspect multi-role union permissions from GET /api/roles and probe live backend authorization guards."
      />

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Current Session</h2>
          {user ? <RoleBadges user={user} maxVisible={5} /> : <Badge>GUEST</Badge>}
        </div>
        <p className="text-xs text-ink-muted">
          {user
            ? `${user.name} (${user.email}) • Roles: [${userRoles.join(', ')}]`
            : 'Not logged in — probes expect 401.'}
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

      {Array.isArray(liveRoles) && liveRoles.length > 0 && (
        <Card className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-ink">
              Live Roles Matrix (from GET /api/roles)
            </h2>
            <p className="text-xs text-ink-muted">
              Columns present in the database Role collection with active user roles highlighted.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-ink-muted">
                  <th className="py-2 pr-3 font-semibold">Permission</th>
                  {liveRoles.map((r) => (
                    <th
                      key={r.key}
                      className={`px-2 py-2 text-center font-semibold ${
                        userRoles.includes(r.key) ? 'bg-primary-50 text-primary-900' : ''
                      }`}
                    >
                      {r.key}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {PERMISSION_VALUES.map((perm) => (
                  <tr key={perm}>
                    <td className="py-2 pr-3 font-mono text-ink">{perm}</td>
                    {liveRoles.map((r) => {
                      const allowed = (r.permissions || []).includes(perm);
                      const isCurrentCol = userRoles.includes(r.key);
                      return (
                        <td
                          key={`${perm}-${r.key}`}
                          className={`px-2 py-2 text-center ${
                            isCurrentCol ? 'bg-primary-50/70 font-semibold' : ''
                          }`}
                        >
                          {allowed ? (
                            <span className="text-success-700">Yes</span>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">Endpoint Probes</h2>
            <p className="text-xs text-ink-muted">
              Expected outcomes evaluate against your current multi-role union permissions.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Select
              aria-label="Permission parameter to test"
              value={selectedPermission}
              onChange={(e) => setSelectedPermission(e.target.value)}
            >
              {PERMISSION_VALUES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="space-y-3">
          {probes.map((probe) => {
            const result = probeResults[probe.key];
            const expected = getExpectedOutcome(
              probe.key,
              user,
              permissions,
              selectedPermission
            );

            return (
              <div
                key={probe.key}
                className="rounded-xl border border-border p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">{probe.label}</p>
                    <p className="text-xs font-mono text-ink-muted">
                      {probe.method || 'GET'} /api{probe.path} · Expected: {expected.label}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {result && (
                      <>
                        <Badge variant={result.pass ? 'success' : 'danger'}>
                          {result.pass ? 'PASS' : 'FAIL'} ({result.status})
                        </Badge>
                        <span className="text-xs text-ink-muted">
                          {result.durationMs} ms
                        </span>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      loading={probingKey === probe.key}
                      onClick={() => runProbe(probe)}
                    >
                      Run Probe
                    </Button>
                  </div>
                </div>
                {result && (
                  <pre className="rounded-lg bg-surface-muted p-2.5 text-xs overflow-auto">
                    <code>{JSON.stringify(result.payload, null, 2)}</code>
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};

export default RbacCheck;
