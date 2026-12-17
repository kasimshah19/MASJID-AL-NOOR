import { useCallback, useEffect, useState } from 'react';
import useAuth from '../../../hooks/useAuth.js';
import { ROLE_VALUES } from '../../../config/permissions.js';
import {
  getUsers,
  updateUserRole,
  updateUserStatus,
} from '../../../api/users.api.js';
import useFetch from '../../../hooks/useFetch.js';
import Card from '../../../components/ui/Card.jsx';
import Spinner from '../../../components/ui/Spinner.jsx';
import ErrorMessage from '../../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import ConfirmModal from '../../../components/ui/ConfirmModal.jsx';
import Toast from '../../../components/ui/Toast.jsx';
import { formatDate } from '../../../utils/formatTime.js';

const ROLE_BADGE_CLASSES = {
  ADMIN: 'bg-purple-100 text-purple-900',
  IMAM: 'bg-emerald-100 text-emerald-900',
  MEMBER: 'bg-slate-100 text-slate-800',
};

const AdminUsers = () => {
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

  const renderModalText = () => {
    if (!pendingAction) return { title: '', message: '' };
    if (pendingAction.type === 'role') {
      return {
        title: 'Confirm Role Change',
        message: `Change ${pendingAction.user.name}'s role from ${pendingAction.user.role} to ${pendingAction.nextRole}?`,
      };
    }
    return {
      title: pendingAction.nextIsActive ? 'Activate User' : 'Deactivate User',
      message: pendingAction.nextIsActive
        ? `Restore access for ${pendingAction.user.name}?`
        : `Deactivate ${pendingAction.user.name}? They will be logged out on their next request.`,
    };
  };

  const modalText = renderModalText();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
        <p className="text-sm text-slate-600">
          Manage member roles and account status across the masjid portal.
        </p>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="user-search" className="block text-xs font-semibold text-slate-700 mb-1">
              Search name or email
            </label>
            <input
              id="user-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search users..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="user-role-filter" className="block text-xs font-semibold text-slate-700 mb-1">
              Role
            </label>
            <select
              id="user-role-filter"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
            >
              <option value="ALL">All roles</option>
              {ROLE_VALUES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="user-status-filter" className="block text-xs font-semibold text-slate-700 mb-1">
              Status
            </label>
            <select
              id="user-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
            >
              <option value="ALL">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Deactivated</option>
            </select>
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
          {/* Desktop Table */}
          <Card className="hidden md:block p-0 overflow-hidden">
            <div tabIndex={0} role="region" aria-label="Users table" className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">Registered masjid users</caption>
                <thead className="bg-slate-100 border-b border-slate-200">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase text-slate-700">
                      Name
                    </th>
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase text-slate-700">
                      Email
                    </th>
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase text-slate-700">
                      Role
                    </th>
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase text-slate-700">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase text-slate-700">
                      Joined
                    </th>
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase text-slate-700">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {users.map((row) => {
                    const isSelf = row._id === currentUser?._id;
                    const selfTitle = isSelf
                      ? 'You cannot change your own account here'
                      : undefined;

                    return (
                      <tr key={row._id} className="bg-white">
                        <th scope="row" className="px-4 py-3 font-semibold text-slate-900">
                          <div>{row.name}</div>
                          {isSelf && (
                            <span className="text-[11px] font-normal text-emerald-700">
                              (You)
                            </span>
                          )}
                        </th>
                        <td className="px-4 py-3 text-slate-600">{row.email}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              ROLE_BADGE_CLASSES[row.role] || ROLE_BADGE_CLASSES.MEMBER
                            }`}
                          >
                            {row.role}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              row.isActive
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-rose-50 text-rose-800'
                            }`}
                          >
                            {row.isActive ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                          {formatDate(row.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <select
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
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {ROLE_VALUES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              title={selfTitle}
                              disabled={isSelf}
                              onClick={() =>
                                setPendingAction({
                                  type: 'status',
                                  user: row,
                                  nextIsActive: !row.isActive,
                                })
                              }
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                                row.isActive
                                  ? 'border-rose-300 text-rose-700 hover:bg-rose-50'
                                  : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {row.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Cards */}
          <ul className="md:hidden space-y-3">
            {users.map((row) => {
              const isSelf = row._id === currentUser?._id;
              const selfTitle = isSelf
                ? 'You cannot change your own account here'
                : undefined;

              return (
                <li key={row._id}>
                  <Card className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">
                          {row.name} {isSelf && <span className="text-xs text-emerald-700">(You)</span>}
                        </p>
                        <p className="text-xs text-slate-600">{row.email}</p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          ROLE_BADGE_CLASSES[row.role] || ROLE_BADGE_CLASSES.MEMBER
                        }`}
                      >
                        {row.role}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          row.isActive
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-rose-50 text-rose-800'
                        }`}
                      >
                        {row.isActive ? 'Active' : 'Deactivated'}
                      </span>
                      <span>Joined {formatDate(row.createdAt)}</span>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <select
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
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-50"
                      >
                        {ROLE_VALUES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        title={selfTitle}
                        disabled={isSelf}
                        onClick={() =>
                          setPendingAction({
                            type: 'status',
                            user: row,
                            nextIsActive: !row.isActive,
                          })
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                          row.isActive
                            ? 'border-rose-300 text-rose-700 hover:bg-rose-50'
                            : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                        }`}
                      >
                        {row.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>

          {/* Pagination */}
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-slate-600">
              Page {pagination.page} of {Math.max(pagination.totalPages, 1)} ({pagination.total}{' '}
              total)
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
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
