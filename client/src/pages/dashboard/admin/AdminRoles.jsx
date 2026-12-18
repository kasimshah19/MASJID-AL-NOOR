import { useCallback, useMemo } from 'react';
import { Check, Info, Minus, ShieldCheck } from 'lucide-react';
import { getRoles } from '../../../api/roles.api.js';
import useFetch from '../../../hooks/useFetch.js';
import useDocumentTitle from '../../../hooks/useDocumentTitle.js';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import Card from '../../../components/ui/Card.jsx';
import Badge from '../../../components/ui/Badge.jsx';
import RoleBadge from '../../../components/ui/RoleBadge.jsx';
import Spinner from '../../../components/ui/Spinner.jsx';
import ErrorMessage from '../../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';

/**
 * Read-only RBAC v2 Roles & Permissions overview (/dashboard/admin/roles).
 */
const AdminRoles = () => {
  useDocumentTitle('Roles & Permissions');

  const fetcher = useCallback(({ signal }) => getRoles({ signal }), []);
  const { data: rolesData, loading, error, refetch } = useFetch(fetcher, []);
  const roles = useMemo(
    () => (Array.isArray(rolesData) ? rolesData : []),
    [rolesData]
  );

  const groupedPermissions = useMemo(() => {
    const allPerms = new Set();
    for (const role of roles) {
      for (const perm of role.permissions || []) {
        allPerms.add(perm);
      }
    }

    const byResource = {};
    for (const perm of [...allPerms].sort()) {
      const [resource] = perm.split('.');
      if (!byResource[resource]) {
        byResource[resource] = [];
      }
      byResource[resource].push(perm);
    }
    return Object.entries(byResource).map(([resource, perms]) => ({
      resource,
      perms,
    }));
  }, [roles]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="Read-only reference of every system role, user assignment count, and permission grant."
      />

      <Card padding="sm" className="border-info-200 bg-info-50/50">
        <div className="flex items-start gap-2.5 text-sm text-info-900">
          <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Role permissions are managed in code in this version. To assign roles to
            an account, visit <strong>Users → Manage roles</strong>.
          </p>
        </div>
      </Card>

      {loading ? (
        <Card>
          <Spinner label="Loading roles and permissions..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : roles.length === 0 ? (
        <EmptyState
          title="No roles found"
          description="No RBAC roles have been synchronized into the database yet."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {roles.map((role) => (
              <Card key={role.key} padding="sm" className="flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <RoleBadge role={role.key} />
                    <Badge variant="neutral">
                      {role.userCount ?? 0} {role.userCount === 1 ? 'user' : 'users'}
                    </Badge>
                  </div>
                  <h2 className="text-base font-bold text-ink">{role.name}</h2>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {role.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-border flex items-center justify-between text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary-700" aria-hidden="true" />
                    {(role.permissions || []).length} permissions
                  </span>
                  <span>Priority {role.priority}</span>
                </div>
              </Card>
            ))}
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="overflow-x-auto max-h-[70vh]">
              <table className="w-full text-left text-xs border-collapse">
                <caption className="sr-only">
                  Permissions matrix grouped by resource across system roles
                </caption>
                <thead className="sticky top-0 z-20 bg-surface-muted border-b border-border">
                  <tr>
                    <th
                      scope="col"
                      className="sticky left-0 z-30 bg-surface-muted px-4 py-3 font-semibold uppercase tracking-wider text-ink-muted border-r border-border min-w-[210px]"
                    >
                      Permission
                    </th>
                    {roles.map((role) => (
                      <th
                        key={role.key}
                        scope="col"
                        className="px-3 py-3 text-center font-semibold uppercase tracking-wider text-ink whitespace-nowrap"
                      >
                        <RoleBadge role={role.key} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface">
                  {groupedPermissions.map((group) => (
                    <FragmentRows key={group.resource} group={group} roles={roles} />
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
};

const FragmentRows = ({ group, roles }) => (
  <>
    <tr className="bg-surface-muted/40">
      <th
        colSpan={roles.length + 1}
        scope="colgroup"
        className="px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-ink-muted"
      >
        {group.resource}
      </th>
    </tr>
    {group.perms.map((perm) => (
      <tr key={perm} className="hover:bg-surface-muted/30">
        <td className="sticky left-0 z-10 bg-surface px-4 py-2.5 font-mono text-xs text-ink border-r border-border whitespace-nowrap">
          {perm}
        </td>
        {roles.map((role) => {
          const allowed = (role.permissions || []).includes(perm);
          return (
            <td key={`${perm}-${role.key}`} className="px-3 py-2.5 text-center">
              {allowed ? (
                <span className="inline-flex items-center justify-center rounded-full bg-success-50 p-1 text-success-700 border border-success-200">
                  <Check className="h-3.5 w-3.5" aria-label={`${role.key} has ${perm}`} />
                </span>
              ) : (
                <span className="inline-flex items-center justify-center text-ink-muted/40">
                  <Minus className="h-3.5 w-3.5" aria-label="Not granted" />
                </span>
              )}
            </td>
          );
        })}
      </tr>
    ))}
  </>
);

export default AdminRoles;
