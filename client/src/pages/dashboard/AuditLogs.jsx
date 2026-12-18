import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Copy, Eye } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { PERMISSIONS } from '../../config/permissions.js';
import { getAuditLogActions, getAuditLogs } from '../../api/auditLogs.api.js';
import { getUsers } from '../../api/users.api.js';
import { formatDateTime } from '../../utils/formatDate.js';
import { getAuditActionLabel } from '../../utils/auditLabels.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Select from '../../components/ui/Select.jsx';
import Input from '../../components/ui/Input.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import RoleBadges from '../../components/ui/RoleBadges.jsx';
import ResponsiveTable from '../../components/ui/ResponsiveTable.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Modal from '../../components/ui/Modal.jsx';

const OUTCOME_VARIANTS = {
  success: 'success',
  denied: 'warning',
  failure: 'danger',
};

const ENTITY_TYPES = [
  'User',
  'Auth',
  'Announcement',
  'PrayerTime',
  'MasjidSettings',
  'Route',
];

const toStartIso = (dateStr) =>
  dateStr ? new Date(`${dateStr}T00:00:00.000Z`).toISOString() : undefined;

const toEndIso = (dateStr) =>
  dateStr ? new Date(`${dateStr}T23:59:59.999Z`).toISOString() : undefined;

/**
 * Read-only immutable Audit Log explorer (/dashboard/audit-logs).
 */
const AuditLogs = () => {
  useDocumentTitle('Audit Log');
  const { hasPermission } = useAuth();
  const canBrowseUsers = hasPermission(PERMISSIONS.USERS_READ);

  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedLog, setSelectedLog] = useState(null);
  const [copiedReqId, setCopiedReqId] = useState(false);

  const actionFilter = searchParams.get('action') || '';
  const outcomeFilter = searchParams.get('outcome') || '';
  const entityTypeFilter = searchParams.get('entityType') || '';
  const actorFilter = searchParams.get('actor') || '';
  const fromFilter = searchParams.get('from') || '';
  const toFilter = searchParams.get('to') || '';
  const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const updateParams = useCallback(
    (updates) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(updates).forEach(([key, val]) => {
            if (val === undefined || val === null || val === '') {
              next.delete(key);
            } else {
              next.set(key, String(val));
            }
          });
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const fetchActions = useCallback(
    ({ signal }) => getAuditLogActions({ signal }),
    []
  );
  const { data: actionOptionsData } = useFetch(fetchActions, []);
  const actionOptions = Array.isArray(actionOptionsData) ? actionOptionsData : [];

  const fetchActors = useCallback(
    ({ signal }) =>
      canBrowseUsers
        ? getUsers({ limit: 50, sort: 'name', order: 'asc' }, { signal })
        : Promise.resolve({ data: [] }),
    [canBrowseUsers]
  );
  const { data: actorsData } = useFetch(fetchActors, [canBrowseUsers]);
  const userOptions = Array.isArray(actorsData?.data) ? actorsData.data : [];

  const fetchLogs = useCallback(
    ({ signal }) =>
      getAuditLogs(
        {
          page,
          limit: 20,
          action: actionFilter || undefined,
          outcome: outcomeFilter || undefined,
          entityType: entityTypeFilter || undefined,
          actor: /^[a-fA-F0-9]{24}$/.test(actorFilter.trim())
            ? actorFilter.trim()
            : undefined,
          from: toStartIso(fromFilter),
          to: toEndIso(toFilter),
        },
        { signal }
      ),
    [page, actionFilter, outcomeFilter, entityTypeFilter, actorFilter, fromFilter, toFilter]
  );

  const { data, loading, error, refetch } = useFetch(fetchLogs, [
    page,
    actionFilter,
    outcomeFilter,
    entityTypeFilter,
    actorFilter,
    fromFilter,
    toFilter,
  ]);

  const logs = data?.data || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };

  const openLogDetail = (row) => {
    setCopiedReqId(false);
    setSelectedLog(row);
  };

  const handleCopyRequestId = async (requestId) => {
    if (!requestId) return;
    try {
      await navigator.clipboard.writeText(requestId);
      setCopiedReqId(true);
    } catch {
      // Clipboard blocked in non-HTTPS test contexts
    }
  };

  const hasFilters = Boolean(
    actionFilter ||
      outcomeFilter ||
      entityTypeFilter ||
      actorFilter ||
      fromFilter ||
      toFilter
  );

  const columns = [
    {
      key: 'createdAt',
      header: 'Time',
      className: 'whitespace-nowrap text-xs text-ink-muted',
      render: (row) => formatDateTime(row.createdAt),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <div className="space-y-1">
          <p className="font-semibold text-ink text-xs">
            {row.actorName || 'Guest'}
          </p>
          <RoleBadges
            roles={row.actorRoles}
            maxVisible={2}
            emptyLabel="Unauthenticated"
          />
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-ink">
            {getAuditActionLabel(row.action)}
          </p>
          <p className="font-mono text-[11px] text-ink-muted">{row.action}</p>
        </div>
      ),
    },
    {
      key: 'entity',
      header: 'Target',
      render: (row) => (
        <div className="text-xs">
          <span className="font-medium text-ink">{row.entityType}</span>
          {row.entityId && (
            <p className="font-mono text-[11px] text-ink-muted truncate max-w-[140px]">
              {row.entityId}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (row) => (
        <Badge variant={OUTCOME_VARIANTS[row.outcome] || 'neutral'}>
          {row.outcome}
        </Badge>
      ),
    },
    {
      key: 'ip',
      header: 'IP',
      className: 'font-mono text-xs text-ink-muted whitespace-nowrap',
      render: (row) => row.ip || '—',
    },
    {
      key: 'inspect',
      header: 'Details',
      render: (row) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => openLogDetail(row)}
          aria-label={`Inspect audit entry ${row._id}`}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Details
        </Button>
      ),
    },
  ];

  const metadataEntries =
    selectedLog?.metadata && typeof selectedLog.metadata === 'object'
      ? Object.entries(selectedLog.metadata)
      : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        description="Immutable security and administration activity log (read-only)."
      />

      <Card padding="sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="audit-action"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Action
            </label>
            <Select
              id="audit-action"
              value={actionFilter}
              onChange={(e) => updateParams({ action: e.target.value, page: 1 })}
            >
              <option value="">All actions</option>
              {actionOptions.map((act) => (
                <option key={act} value={act}>
                  {getAuditActionLabel(act)} ({act})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label
              htmlFor="audit-outcome"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Outcome
            </label>
            <Select
              id="audit-outcome"
              value={outcomeFilter}
              onChange={(e) => updateParams({ outcome: e.target.value, page: 1 })}
            >
              <option value="">All outcomes</option>
              <option value="success">Success</option>
              <option value="denied">Denied (403)</option>
              <option value="failure">Failure</option>
            </Select>
          </div>

          <div>
            <label
              htmlFor="audit-entity"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Entity Type
            </label>
            <Select
              id="audit-entity"
              value={entityTypeFilter}
              onChange={(e) =>
                updateParams({ entityType: e.target.value, page: 1 })
              }
            >
              <option value="">All entities</option>
              {ENTITY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label
              htmlFor="audit-actor"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Actor
            </label>
            {canBrowseUsers && userOptions.length > 0 ? (
              <Select
                id="audit-actor"
                value={actorFilter}
                onChange={(e) =>
                  updateParams({ actor: e.target.value, page: 1 })
                }
              >
                <option value="">All actors</option>
                {userOptions.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                id="audit-actor"
                type="text"
                value={actorFilter}
                onChange={(e) =>
                  updateParams({ actor: e.target.value, page: 1 })
                }
                placeholder="Paste 24-char user ID..."
              />
            )}
          </div>

          <div>
            <label
              htmlFor="audit-from"
              className="block text-xs font-semibold text-ink mb-1"
            >
              From Date
            </label>
            <Input
              id="audit-from"
              type="date"
              value={fromFilter}
              onChange={(e) => updateParams({ from: e.target.value, page: 1 })}
            />
          </div>

          <div>
            <label
              htmlFor="audit-to"
              className="block text-xs font-semibold text-ink mb-1"
            >
              To Date
            </label>
            <Input
              id="audit-to"
              type="date"
              value={toFilter}
              onChange={(e) => updateParams({ to: e.target.value, page: 1 })}
            />
          </div>
        </div>

        {hasFilters && (
          <div className="mt-3 flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSearchParams({}, { replace: true })}
            >
              Clear filters
            </Button>
          </div>
        )}
      </Card>

      {loading ? (
        <Card>
          <Spinner label="Loading audit log..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No audit events match"
          description={
            hasFilters
              ? 'Try widening your filters or date range.'
              : 'Recorded security and administrative actions will appear here.'
          }
        />
      ) : (
        <div className="space-y-4">
          <ResponsiveTable
            caption="Immutable audit events"
            columns={columns}
            data={logs}
            renderMobileCard={(row) => (
              <Card padding="sm" className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={OUTCOME_VARIANTS[row.outcome] || 'neutral'}>
                    {row.outcome}
                  </Badge>
                  <span className="text-xs text-ink-muted">
                    {formatDateTime(row.createdAt)}
                  </span>
                </div>

                <div>
                  <p className="font-bold text-sm text-ink">
                    {getAuditActionLabel(row.action)}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted">
                    {row.action} • {row.entityType}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-ink">
                      {row.actorName || 'Guest'}
                    </span>
                    <RoleBadges
                      roles={row.actorRoles}
                      maxVisible={2}
                      emptyLabel="Guest"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openLogDetail(row)}
                  >
                    Details
                  </Button>
                </div>
              </Card>
            )}
          />

          <Pagination
            page={pagination.page}
            totalPages={pagination.pages || pagination.totalPages || 1}
            total={pagination.total}
            onPageChange={(nextPage) => updateParams({ page: nextPage })}
          />
        </div>
      )}

      <Modal
        open={Boolean(selectedLog)}
        title="Audit Event Details"
        onClose={() => setSelectedLog(null)}
      >
        {selectedLog && (
          <div className="space-y-4 text-sm">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-surface-muted/40 p-3">
              <div>
                <dt className="text-xs font-semibold text-ink-muted">Action</dt>
                <dd className="font-semibold text-ink">
                  {getAuditActionLabel(selectedLog.action)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink-muted">Outcome</dt>
                <dd>
                  <Badge
                    variant={OUTCOME_VARIANTS[selectedLog.outcome] || 'neutral'}
                  >
                    {selectedLog.outcome}
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink-muted">Actor</dt>
                <dd className="text-ink font-medium">
                  {selectedLog.actorName || 'Guest'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink-muted">Timestamp</dt>
                <dd className="text-ink">
                  {formatDateTime(selectedLog.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink-muted">Entity</dt>
                <dd className="font-mono text-xs text-ink">
                  {selectedLog.entityType}
                  {selectedLog.entityId ? ` (${selectedLog.entityId})` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink-muted">IP Address</dt>
                <dd className="font-mono text-xs text-ink">
                  {selectedLog.ip || '—'}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Request ID
                </span>
                {selectedLog.requestId && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCopyRequestId(selectedLog.requestId)}
                  >
                    {copiedReqId ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-success-700" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy Request ID
                      </>
                    )}
                  </Button>
                )}
              </div>
              <p className="rounded-lg border border-border bg-surface-muted/30 px-3 py-2 font-mono text-xs text-ink break-all">
                {selectedLog.requestId || 'Not available'}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                User Agent
              </span>
              <p className="rounded-lg border border-border bg-surface-muted/30 px-3 py-2 font-mono text-xs text-ink-muted break-words">
                {selectedLog.userAgent || 'Not recorded'}
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Sanitized Metadata
              </span>
              {metadataEntries.length === 0 ? (
                <p className="text-xs text-ink-muted">No metadata recorded.</p>
              ) : (
                <dl className="rounded-xl border border-border divide-y divide-border">
                  {metadataEntries.map(([key, value]) => (
                    <div
                      key={key}
                      className="flex flex-wrap justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <dt className="font-mono font-semibold text-ink-muted">
                        {key}
                      </dt>
                      <dd className="font-mono text-ink break-all">
                        {typeof value === 'object'
                          ? JSON.stringify(value)
                          : String(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AuditLogs;
