import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  KeyRound,
  Pencil,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import useAuth from '../../../hooks/useAuth.js';
import useDocumentTitle from '../../../hooks/useDocumentTitle.js';
import { ROLE_LABELS, ROLE_VALUES } from '../../../config/permissions.js';
import {
  createUser,
  getUsers,
  resetUserPassword,
  updateUserDetails,
  updateUserStatus,
} from '../../../api/users.api.js';
import useFetch from '../../../hooks/useFetch.js';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import Card from '../../../components/ui/Card.jsx';
import Input from '../../../components/ui/Input.jsx';
import Select from '../../../components/ui/Select.jsx';
import Button from '../../../components/ui/Button.jsx';
import Badge from '../../../components/ui/Badge.jsx';
import RoleBadges from '../../../components/ui/RoleBadges.jsx';
import ResponsiveTable from '../../../components/ui/ResponsiveTable.jsx';
import Pagination from '../../../components/ui/Pagination.jsx';
import Spinner from '../../../components/ui/Spinner.jsx';
import ErrorMessage from '../../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import ConfirmModal from '../../../components/ui/ConfirmModal.jsx';
import Toast from '../../../components/ui/Toast.jsx';
import UserFormModal from '../../../components/dashboard/UserFormModal.jsx';
import ManageRolesModal from '../../../components/dashboard/ManageRolesModal.jsx';
import TemporaryPasswordModal from '../../../components/dashboard/TemporaryPasswordModal.jsx';
import { formatDate } from '../../../utils/formatDate.js';

const SORT_OPTIONS = ['createdAt', 'name', 'role', 'lastLoginAt'];

const AdminUsers = () => {
  useDocumentTitle('User Management');
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get('search') || '';
  const roleFilter = ROLE_VALUES.includes(searchParams.get('role'))
    ? searchParams.get('role')
    : 'ALL';
  const rawStatus = searchParams.get('status');
  const statusFilter =
    rawStatus === 'true' || rawStatus === 'false' ? rawStatus : 'ALL';
  const sortField = SORT_OPTIONS.includes(searchParams.get('sort'))
    ? searchParams.get('sort')
    : 'createdAt';
  const sortOrder = searchParams.get('order') === 'asc' ? 'asc' : 'desc';
  const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [pendingAction, setPendingAction] = useState(null);
  const [mutating, setMutating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [managingRolesUser, setManagingRolesUser] = useState(null);
  const [tempPasswordInfo, setTempPasswordInfo] = useState(null);
  const [toast, setToast] = useState(null);

  const updateParams = useCallback(
    (updates, { replace = true } = {}) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(updates).forEach(([key, val]) => {
            if (val === undefined || val === null || val === '' || val === 'ALL') {
              next.delete(key);
            } else {
              next.set(key, String(val));
            }
          });
          return next;
        },
        { replace }
      );
    },
    [setSearchParams]
  );

  // Sync URL query debounced search when input differs from URL param
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return undefined;

    const timer = setTimeout(() => {
      updateParams({ search: trimmed || null, page: 1 });
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, updateParams]);

  const fetcher = useCallback(
    ({ signal }) =>
      getUsers(
        {
          page,
          limit: 10,
          role: roleFilter === 'ALL' ? undefined : roleFilter,
          isActive: statusFilter === 'ALL' ? undefined : statusFilter,
          search: urlSearch || undefined,
          sort: sortField,
          order: sortOrder,
        },
        { signal }
      ),
    [page, roleFilter, statusFilter, urlSearch, sortField, sortOrder]
  );

  const { data, loading, error, refetch } = useFetch(fetcher, [
    page,
    roleFilter,
    statusFilter,
    urlSearch,
    sortField,
    sortOrder,
  ]);

  const users = data?.data || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const handleSort = (field) => {
    const nextOrder =
      sortField === field && sortOrder === 'asc' ? 'desc' : 'asc';
    updateParams({ sort: field, order: nextOrder, page: 1 });
  };

  const renderSortHeader = (label, field) => {
    const active = sortField === field;
    const Icon = !active
      ? ArrowUpDown
      : sortOrder === 'asc'
        ? ArrowUp
        : ArrowDown;

    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        aria-label={`Sort by ${label}`}
        className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-ink-muted hover:text-ink cursor-pointer"
      >
        <span>{label}</span>
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    );
  };

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    setMutating(true);

    try {
      if (pendingAction.type === 'status') {
        await updateUserStatus(pendingAction.user._id, pendingAction.nextIsActive);
        setToast({
          tone: 'success',
          message: `${pendingAction.user.name} has been ${
            pendingAction.nextIsActive ? 'activated' : 'deactivated'
          }.`,
        });
      } else if (pendingAction.type === 'resetPassword') {
        const res = await resetUserPassword(pendingAction.user._id);
        setTempPasswordInfo({
          title: 'Password Reset',
          userEmail: pendingAction.user.email,
          password: res.temporaryPassword,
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

  const handleCreateUser = async (payload) => {
    const result = await createUser(payload);
    setCreateOpen(false);
    setTempPasswordInfo({
      title: 'User Created — Temporary Password',
      userEmail: result.user.email,
      password: result.temporaryPassword,
    });
    refetch();
  };

  const handleEditUser = async (payload) => {
    if (!editingUser) return;
    await updateUserDetails(editingUser._id, payload);
    setToast({
      tone: 'success',
      message: `Updated details for ${payload.name || editingUser.name}.`,
    });
    setEditingUser(null);
    refetch();
  };

  const handleRolesSaved = (updatedUser) => {
    setManagingRolesUser(null);
    setToast({
      tone: 'success',
      message: `Updated roles for ${updatedUser.name}.`,
    });
    refetch();
  };

  const modalText = !pendingAction
    ? { title: '', message: '', variant: 'primary' }
    : pendingAction.type === 'resetPassword'
      ? {
          title: 'Reset User Password',
          message: `Generate a new temporary password for ${pendingAction.user.name}? All active sessions for this user will be logged out immediately.`,
          variant: 'danger',
        }
      : {
          title: pendingAction.nextIsActive ? 'Activate User' : 'Deactivate User',
          message: pendingAction.nextIsActive
            ? `Restore access for ${pendingAction.user.name}?`
            : `Deactivate ${pendingAction.user.name}? They will be logged out on their next request.`,
          variant: pendingAction.nextIsActive ? 'primary' : 'danger',
        };

  const renderActions = (row) => {
    const isSelf = row._id === currentUser?._id;
    const selfTitle = isSelf ? 'You cannot change your own account here' : undefined;

    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Button to={`/dashboard/admin/users/${row._id}`} variant="ghost" size="sm">
          View
        </Button>

        <Button
          variant="outline"
          size="sm"
          aria-label={`Edit ${row.name}`}
          onClick={() => setEditingUser(row)}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>

        <Button
          variant="outline"
          size="sm"
          title={selfTitle}
          disabled={isSelf}
          aria-label={`Manage roles for ${row.name}`}
          onClick={() => setManagingRolesUser(row)}
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Manage roles
        </Button>

        <Button
          variant="outline"
          size="sm"
          title={selfTitle}
          disabled={isSelf}
          aria-label={`Reset password for ${row.name}`}
          onClick={() =>
            setPendingAction({
              type: 'resetPassword',
              user: row,
            })
          }
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Password
        </Button>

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
      header: renderSortHeader('Name', 'name'),
      render: (row) => (
        <div className="space-y-1">
          <div>
            <span>{row.name}</span>
            {row._id === currentUser?._id && (
              <span className="ml-1.5 text-[11px] font-normal text-primary-700">
                (You)
              </span>
            )}
          </div>
          <p className="text-xs font-normal text-ink-muted">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: renderSortHeader('Roles', 'role'),
      render: (row) => <RoleBadges user={row} maxVisible={3} />,
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={row.isActive ? 'success' : 'danger'}>
            {row.isActive ? 'Active' : 'Deactivated'}
          </Badge>
          {row.mustChangePassword && (
            <Badge variant="warning">Must change password</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: renderSortHeader('Joined', 'createdAt'),
      className: 'text-ink-muted whitespace-nowrap',
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: 'lastLoginAt',
      header: renderSortHeader('Last Login', 'lastLoginAt'),
      className: 'text-ink-muted whitespace-nowrap',
      render: (row) => (row.lastLoginAt ? formatDate(row.lastLoginAt) : 'Never'),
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
        description="Manage member accounts, multi-role assignments, and password resets across the masjid portal."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add User
          </Button>
        }
      />

      <Card padding="sm">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="user-search"
              className="block text-xs font-semibold text-ink mb-1"
            >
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
              onChange={(e) =>
                updateParams({ role: e.target.value, page: 1 })
              }
            >
              <option value="ALL">All roles</option>
              {ROLE_VALUES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role] || role}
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
              onChange={(e) =>
                updateParams({ status: e.target.value, page: 1 })
              }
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
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-ink break-words">
                      {row.name}{' '}
                      {row._id === currentUser?._id && (
                        <span className="text-xs text-primary-700">(You)</span>
                      )}
                    </p>
                    <p className="text-xs text-ink-muted break-all">{row.email}</p>
                  </div>
                  <RoleBadges user={row} maxVisible={3} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant={row.isActive ? 'success' : 'danger'}>
                      {row.isActive ? 'Active' : 'Deactivated'}
                    </Badge>
                    {row.mustChangePassword && (
                      <Badge variant="warning">Must change password</Badge>
                    )}
                  </div>
                  <span>
                    Joined {formatDate(row.createdAt)} · Last login{' '}
                    {row.lastLoginAt ? formatDate(row.lastLoginAt) : 'Never'}
                  </span>
                </div>

                <div className="pt-2 border-t border-border">
                  {renderActions(row)}
                </div>
              </Card>
            )}
          />

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={(nextPage) => updateParams({ page: nextPage })}
          />
        </div>
      )}

      <UserFormModal
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateUser}
      />

      <UserFormModal
        open={Boolean(editingUser)}
        mode="edit"
        initialUser={editingUser}
        onClose={() => setEditingUser(null)}
        onSubmit={handleEditUser}
      />

      <ManageRolesModal
        open={Boolean(managingRolesUser)}
        user={managingRolesUser}
        onClose={() => setManagingRolesUser(null)}
        onSaved={handleRolesSaved}
        onErrorToast={(msg) => setToast({ tone: 'error', message: msg })}
      />

      <TemporaryPasswordModal
        open={Boolean(tempPasswordInfo)}
        title={tempPasswordInfo?.title}
        userEmail={tempPasswordInfo?.userEmail}
        password={tempPasswordInfo?.password || ''}
        onClose={() => setTempPasswordInfo(null)}
      />

      <ConfirmModal
        open={Boolean(pendingAction)}
        title={modalText.title}
        message={modalText.message}
        variant={modalText.variant}
        loading={mutating}
        confirmLabel="Confirm"
        onConfirm={handleConfirmAction}
        onCancel={() => !mutating && setPendingAction(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default AdminUsers;
