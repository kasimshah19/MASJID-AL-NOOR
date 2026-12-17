import { useCallback, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowLeft, KeyRound, Pencil } from 'lucide-react';
import useAuth from '../../../hooks/useAuth.js';
import useFetch from '../../../hooks/useFetch.js';
import useDocumentTitle from '../../../hooks/useDocumentTitle.js';
import { ROLE_VALUES } from '../../../config/permissions.js';
import {
  getUserById,
  resetUserPassword,
  updateUserDetails,
  updateUserRole,
  updateUserStatus,
} from '../../../api/users.api.js';
import { formatDate, formatDateTime } from '../../../utils/formatDate.js';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import Card from '../../../components/ui/Card.jsx';
import Button from '../../../components/ui/Button.jsx';
import Badge from '../../../components/ui/Badge.jsx';
import RoleBadge from '../../../components/ui/RoleBadge.jsx';
import Select from '../../../components/ui/Select.jsx';
import Spinner from '../../../components/ui/Spinner.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import ErrorMessage from '../../../components/ui/ErrorMessage.jsx';
import ConfirmModal from '../../../components/ui/ConfirmModal.jsx';
import Toast from '../../../components/ui/Toast.jsx';
import UserFormModal from '../../../components/dashboard/UserFormModal.jsx';
import TemporaryPasswordModal from '../../../components/dashboard/TemporaryPasswordModal.jsx';

/**
 * Admin user detail screen (/dashboard/admin/users/:id) showing account metadata,
 * authored announcement count, and user management actions.
 */
const AdminUserDetail = () => {
  useDocumentTitle('User Details');
  const { id } = useParams();
  const { user: currentUser } = useAuth();

  const fetcher = useCallback(({ signal }) => getUserById(id, { signal }), [id]);
  const { data: targetUser, loading, error, refetch } = useFetch(fetcher, [id]);

  const [editOpen, setEditOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [mutating, setMutating] = useState(false);
  const [tempPasswordInfo, setTempPasswordInfo] = useState(null);
  const [toast, setToast] = useState(null);

  const isSelf = targetUser?._id === currentUser?._id;
  const selfTitle = isSelf ? 'You cannot change your own account here' : undefined;

  const handleConfirm = async () => {
    if (!pendingAction || !targetUser) return;
    setMutating(true);
    try {
      if (pendingAction.type === 'role') {
        await updateUserRole(targetUser._id, pendingAction.nextRole);
        setToast({
          tone: 'success',
          message: `Updated ${targetUser.name}'s role to ${pendingAction.nextRole}.`,
        });
      } else if (pendingAction.type === 'status') {
        await updateUserStatus(targetUser._id, pendingAction.nextIsActive);
        setToast({
          tone: 'success',
          message: `${targetUser.name} has been ${
            pendingAction.nextIsActive ? 'activated' : 'deactivated'
          }.`,
        });
      } else if (pendingAction.type === 'resetPassword') {
        const res = await resetUserPassword(targetUser._id);
        setTempPasswordInfo({
          title: 'Password Reset',
          userEmail: targetUser.email,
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

  const handleEditSubmit = async (payload) => {
    await updateUserDetails(targetUser._id, payload);
    setEditOpen(false);
    setToast({ tone: 'success', message: 'User details updated.' });
    refetch();
  };

  if (loading) {
    return (
      <Card>
        <Spinner label="Loading user details..." />
      </Card>
    );
  }

  if (error?.status === 404 || error?.status === 400) {
    return (
      <EmptyState
        title="User not found"
        description="The requested user record could not be found."
        action={
          <Button to="/dashboard/admin/users" variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Users
          </Button>
        }
      />
    );
  }

  if (error) {
    return <ErrorMessage error={error} onRetry={refetch} />;
  }

  if (!targetUser) return null;

  const confirmText = !pendingAction
    ? { title: '', message: '', variant: 'primary' }
    : pendingAction.type === 'role'
    ? {
        title: 'Confirm Role Change',
        message: `Change ${targetUser.name}'s role from ${targetUser.role} to ${pendingAction.nextRole}?`,
        variant: 'primary',
      }
    : pendingAction.type === 'resetPassword'
    ? {
        title: 'Reset User Password',
        message: `Generate a new temporary password for ${targetUser.name}? Existing sessions will be signed out.`,
        variant: 'danger',
      }
    : {
        title: pendingAction.nextIsActive ? 'Activate User' : 'Deactivate User',
        message: pendingAction.nextIsActive
          ? `Restore access for ${targetUser.name}?`
          : `Deactivate ${targetUser.name}? They will be logged out on their next request.`,
        variant: pendingAction.nextIsActive ? 'primary' : 'danger',
      };

  return (
    <div className="space-y-6">
      <PageHeader
        title={targetUser.name}
        description={targetUser.email}
        actions={
          <Button to="/dashboard/admin/users" variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Users
          </Button>
        }
      />

      <Card className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <RoleBadge role={targetUser.role} />
            <Badge variant={targetUser.isActive ? 'success' : 'danger'}>
              {targetUser.isActive ? 'Active' : 'Deactivated'}
            </Badge>
            {targetUser.mustChangePassword && (
              <Badge variant="warning">Must change password</Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit Details
            </Button>

            <Select
              aria-label="Change user role"
              title={selfTitle}
              disabled={isSelf}
              value={targetUser.role}
              onChange={(e) => {
                const nextRole = e.target.value;
                if (nextRole !== targetUser.role) {
                  setPendingAction({ type: 'role', nextRole });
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
              onClick={() => setPendingAction({ type: 'resetPassword' })}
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
                  nextIsActive: !targetUser.isActive,
                })
              }
              className={
                targetUser.isActive
                  ? 'border-danger-300 text-danger-700 hover:bg-danger-50'
                  : 'border-primary-200 text-primary-700 hover:bg-primary-50'
              }
            >
              {targetUser.isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        </div>

        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Phone
            </dt>
            <dd className="mt-1 font-medium text-ink">
              {targetUser.phone || 'Not provided'}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Announcements Authored
            </dt>
            <dd className="mt-1 font-semibold text-ink">
              {targetUser.announcementsCount ?? 0}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Member Since
            </dt>
            <dd className="mt-1 font-medium text-ink">
              {formatDate(targetUser.createdAt)}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Last Login
            </dt>
            <dd className="mt-1 font-medium text-ink">
              {targetUser.lastLoginAt ? formatDateTime(targetUser.lastLoginAt) : 'Never'}
            </dd>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Last Password Change
            </dt>
            <dd className="mt-1 font-medium text-ink">
              {targetUser.passwordChangedAt
                ? formatDateTime(targetUser.passwordChangedAt)
                : 'Initial password'}
            </dd>
          </div>
        </dl>
      </Card>

      <UserFormModal
        open={editOpen}
        mode="edit"
        initialUser={targetUser}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEditSubmit}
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
        title={confirmText.title}
        message={confirmText.message}
        variant={confirmText.variant}
        loading={mutating}
        confirmLabel="Confirm"
        onConfirm={handleConfirm}
        onCancel={() => !mutating && setPendingAction(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default AdminUserDetail;
