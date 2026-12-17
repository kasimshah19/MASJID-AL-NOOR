import { useCallback, useEffect, useState } from 'react';
import useAuth from '../../../hooks/useAuth.js';
import useDocumentTitle from '../../../hooks/useDocumentTitle.js';
import { ROLE_VALUES } from '../../../config/permissions.js';
import {
  getUsers,
  updateUserRole,
  updateUserStatus,
} from '../../../api/users.api.js';
import useFetch from '../../../hooks/useFetch.js';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import Card from '../../../components/ui/Card.jsx';
import Input from '../../../components/ui/Input.jsx';
import Select from '../../../components/ui/Select.jsx';
import Button from '../../../components/ui/Button.jsx';
import Badge from '../../../components/ui/Badge.jsx';
import RoleBadge from '../../../components/ui/RoleBadge.jsx';
import ResponsiveTable from '../../../components/ui/ResponsiveTable.jsx';
import Pagination from '../../../components/ui/Pagination.jsx';
import Spinner from '../../../components/ui/Spinner.jsx';
import ErrorMessage from '../../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import ConfirmModal from '../../../components/ui/ConfirmModal.jsx';
import Toast from '../../../components/ui/Toast.jsx';
import { formatDate } from '../../../utils/formatTime.js';

const AdminUsers = () => {
  useDocumentTitle('User Management');
  const { user: currentUser } = useAuth();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [pendingAction, setPendingAction] = useState(null);
  const [mutating, setMutating] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetcher = useCallback(
    ({ signal }) =>
      getUsers(
        {
          page,
          limit: 10,
          role: roleFilter === 'ALL' ? undefined : roleFilter,
          isActive: statusFilter === 'ALL' ? undefined : statusFilter,
          search: debouncedSearch || undefined,
        },
        { signal }
      ),
    [page, roleFilter, statusFilter, debouncedSearch]
  );

  const { data, loading, error, refetch } = useFetch(fetcher, [
    page,
    roleFilter,
    statusFilter,
    debouncedSearch,
  ]);

  const users = data?.data || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    setMutating(true);

    try {
      if (pendingAction.type === 'role') {
        await updateUserRole(pendingAction.user._id, pendingAction.nextRole);
        setToast({
          tone: 'success',
          message: `Updated ${pendingAction.user.name}'s role to ${pendingAction.nextRole}.`,
        });
      } else if (pendingAction.type === 'status') {
        await updateUserStatus(pendingAction.user._id, pendingAction.nextIsActive);
        setToast({
          tone: 'success',
          message: `${pendingAction.user.name} has been ${
            pendingAction.nextIsActive ? 'activated' : 'deactivated'
          }.`,
        });
      }
      setPendingAction(null);
      refetch();
    } catch (err) {
      setToast({
        tone: 'error',
        message: err?.message || 'Action failed. Please try again.',
      });
      setPendingAction(null);
    } finally {
      setMutating(false);
    }
  };

  const modalText = !pendingAction
    ? { title: '', message: '' }
    : pendingAction.type === 'role'
    ? {
        title: 'Confirm Role Change',
        message: `Change ${pendingAction.user.name}'s role from ${pendingAction.user.role} to ${pendingAction.nextRole}?`,
      }
    : {
        title: pendingAction.nextIsActive ? 'Activate User' : 'Deactivate User',
        message: pendingAction.nextIsActive
          ? `Restore access for ${pendingAction.user.name}?`
          : `Deactivate ${pendingAction.user.name}? They will be logged out on their next request.`,
      };

  const renderActions = (row) => {
    const isSelf = row._id === currentUser?._id;
    const selfTitle = isSelf ? 'You cannot change your own account here' : undefined;

    return (
      <div className="flex items-center gap-2">
        <Select
          aria-label={`Change role for ${row.name}`}
          title={selfTitle}
          disabled={isSelf}
          value={row.role}
          onChange={(e) => {
            const nextRole = e.target.value;
            if (nextRole !== row.role) {
              setPendingAction({
                type: 'role',
                user: row,
                nextRole,
              });
            }
          }}
          className="min-h-[36px] text-xs font-semibold w-auto"
        >
          {ROLE_VALUES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>

        <Button
          variant="outline"
          size="sm"
          title={selfTitle}
          disabled={isSelf}
          onClick={() =>
            setPendingAction({
              type: 'status',
              user: row,
              nextIsActive: !row.isActive,
            })
          }
          className={
            row.isActive
              ? 'border-danger-300 text-danger-700 hover:bg-danger-50'
              : 'border-primary-200 text-primary-700 hover:bg-primary-50'
          }
        >
          {row.isActive ? 'Deactivate' : 'Activate'}
        </Button>
      </div>
    );
  };

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (row) => (
        <div>
          <span>{row.name}</span>
          {row._id === currentUser?._id && (
            <span className="ml-1.5 text-[11px] font-normal text-primary-700">(You)</span>
          )}
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      className: 'text-ink-muted',
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => <RoleBadge role={row.role} />,
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.isActive ? 'success' : 'danger'}>
          {row.isActive ? 'Active' : 'Deactivated'}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Joined',
      className: 'text-ink-muted whitespace-nowrap',
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: renderActions,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Manage member roles and account status across the masjid portal."
      />

      <Card padding="sm">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="user-search" className="block text-xs font-semibold text-ink mb-1">
              Search name or email
            </label>
            <Input
              id="user-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search users..."
              className="text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="user-role-filter"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Role
            </label>
            <Select
              id="user-role-filter"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All roles</option>
              {ROLE_VALUES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label
              htmlFor="user-status-filter"
              className="block text-xs font-semibold text-ink mb-1"
            >
              Status
            </label>
            <Select
              id="user-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Deactivated</option>
            </Select>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card>
          <Spinner label="Loading users..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : users.length === 0 ? (
        <EmptyState
          title="No matching users"
          description="Try adjusting your search query or filters."
        />
      ) : (
        <div className="space-y-4">
          <ResponsiveTable
            caption="Registered masjid users"
            columns={columns}
            data={users}
            renderMobileCard={(row) => (
              <Card padding="sm" className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-ink">
                      {row.name}{' '}
                      {row._id === currentUser?._id && (
                        <span className="text-xs text-primary-700">(You)</span>
                      )}
                    </p>
                    <p className="text-xs text-ink-muted">{row.email}</p>
                  </div>
                  <RoleBadge role={row.role} />
                </div>

                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <Badge variant={row.isActive ? 'success' : 'danger'}>
                    {row.isActive ? 'Active' : 'Deactivated'}
                  </Badge>
                  <span>Joined {formatDate(row.createdAt)}</span>
                </div>

                <div className="pt-2 border-t border-border">{renderActions(row)}</div>
              </Card>
            )}
          />

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingAction)}
        title={modalText.title}
        message={modalText.message}
        confirmTone={
          pendingAction?.type === 'status' && !pendingAction.nextIsActive
            ? 'danger'
            : 'primary'
        }
        loading={mutating}
        onCancel={() => setPendingAction(null)}
        onConfirm={handleConfirmAction}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default AdminUsers;
