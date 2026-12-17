import { useCallback, useEffect, useState } from 'react';
import { useBlocker, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Circle, Lock, ShieldAlert } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import {
  changePassword,
  getProfile,
  updateProfile,
} from '../../api/profile.api.js';
import { getDashboardPath } from '../../utils/roleRedirect.js';
import { formatDate, formatDateTime } from '../../utils/formatDate.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import RoleBadge from '../../components/ui/RoleBadge.jsx';
import FormField from '../../components/ui/FormField.jsx';
import Input from '../../components/ui/Input.jsx';
import PasswordInput from '../../components/ui/PasswordInput.jsx';
import Button from '../../components/ui/Button.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import ConfirmModal from '../../components/ui/ConfirmModal.jsx';
import Toast from '../../components/ui/Toast.jsx';

const profileDetailsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(60, 'Name cannot exceed 60 characters'),
  phone: z.string().trim().max(30, 'Phone cannot exceed 30 characters'),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password cannot exceed 72 characters')
      .regex(/[a-zA-Z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'New password must be different from current password',
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

/**
 * Own profile management: view account summary, edit name/phone, and rotate password.
 */
const Profile = () => {
  useDocumentTitle('Profile');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, mustChangePassword, updateUserLocally } = useAuth();

  const isForced = mustChangePassword || searchParams.get('force') === '1';

  const fetchProfile = useCallback(({ signal }) => getProfile({ signal }), []);
  const {
    data: profileData,
    loading: profileLoading,
    error: profileError,
    refetch: refetchProfile,
  } = useFetch(fetchProfile, [], { enabled: !isForced });

  const accountUser = profileData || user;

  const [toast, setToast] = useState(null);
  const [detailsServerError, setDetailsServerError] = useState('');
  const [passwordServerError, setPasswordServerError] = useState('');

  // Form 1: Personal details (name, phone)
  const {
    register: registerDetails,
    handleSubmit: handleDetailsSubmit,
    reset: resetDetails,
    setError: setDetailsError,
    formState: {
      errors: detailsErrors,
      isDirty: detailsDirty,
      dirtyFields: detailsDirtyFields,
      isSubmitting: detailsSaving,
    },
  } = useForm({
    resolver: zodResolver(profileDetailsSchema),
    defaultValues: {
      name: accountUser?.name || '',
      phone: accountUser?.phone || '',
    },
  });

  useEffect(() => {
    if (!accountUser) return;
    resetDetails({
      name: accountUser.name || '',
      phone: accountUser.phone || '',
    });
  }, [accountUser, resetDetails]);

  // Warn user on unsaved profile edits when navigating away (disabled in forced mode)
  const blocker = useBlocker(!isForced && detailsDirty);

  useEffect(() => {
    if (isForced || !detailsDirty) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isForced, detailsDirty]);

  const onSaveDetails = async (values) => {
    setDetailsServerError('');
    const payload = {};
    if (detailsDirtyFields.name) payload.name = values.name;
    if (detailsDirtyFields.phone) payload.phone = values.phone;

    if (Object.keys(payload).length === 0) {
      return;
    }

    try {
      const updated = await updateProfile(payload);
      updateUserLocally(updated);
      resetDetails({
        name: updated.name || '',
        phone: updated.phone || '',
      });
      setToast({ tone: 'success', message: 'Profile updated successfully.' });
    } catch (err) {
      if (Array.isArray(err?.errors)) {
        for (const item of err.errors) {
          if (item?.field === 'name' || item?.field === 'phone') {
            setDetailsError(item.field, { type: 'server', message: item.message });
          }
        }
      }
      setDetailsServerError(err?.message || 'Could not update profile.');
    }
  };

  // Form 2: Change password
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    control: passwordControl,
    reset: resetPasswordForm,
    setError: setPasswordError,
    formState: { errors: passwordErrors, isSubmitting: passwordSaving },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const currentPasswordValue = useWatch({
    control: passwordControl,
    name: 'currentPassword',
    defaultValue: '',
  });
  const newPasswordValue = useWatch({
    control: passwordControl,
    name: 'newPassword',
    defaultValue: '',
  });

  const passwordRules = [
    { label: 'At least 8 characters', met: newPasswordValue.length >= 8 },
    { label: 'At most 72 characters', met: newPasswordValue.length > 0 && newPasswordValue.length <= 72 },
    { label: 'At least one letter', met: /[a-zA-Z]/.test(newPasswordValue) },
    { label: 'At least one number', met: /[0-9]/.test(newPasswordValue) },
    {
      label: 'Different from current password',
      met:
        newPasswordValue.length > 0 &&
        newPasswordValue !== currentPasswordValue,
    },
  ];

  const onSubmitPassword = async (values) => {
    setPasswordServerError('');
    try {
      const response = await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      const updatedUser = response?.data?.user;
      updateUserLocally(updatedUser || { mustChangePassword: false });
      resetPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });

      if (isForced) {
        setToast({
          tone: 'success',
          message: 'Password updated successfully.',
        });
        navigate(getDashboardPath(updatedUser?.role || user?.role), {
          replace: true,
        });
        return;
      }

      setToast({
        tone: 'success',
        message: 'Password updated. Other devices have been logged out.',
      });
    } catch (err) {
      if (Array.isArray(err?.errors)) {
        for (const item of err.errors) {
          if (
            ['currentPassword', 'newPassword'].includes(item?.field)
          ) {
            setPasswordError(item.field, { type: 'server', message: item.message });
          }
        }
      }
      setPasswordServerError(err?.message || 'Could not update password.');
    }
  };

  if (!isForced && profileLoading) {
    return (
      <Card>
        <Spinner label="Loading your profile..." />
      </Card>
    );
  }

  if (!isForced && profileError) {
    return <ErrorMessage error={profileError} onRetry={refetchProfile} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Security"
        description={
          isForced
            ? 'Set a permanent password before continuing to your dashboard.'
            : 'Manage your personal contact information and account password.'
        }
      />

      {isForced && (
        <div
          role="status"
          className="rounded-2xl border border-warning-200 bg-warning-50 p-4 flex items-start gap-3 text-sm text-warning-900"
        >
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">Please set a new password to continue</p>
            <p className="text-xs mt-0.5">
              Your account is currently using a temporary password assigned by an administrator.
            </p>
          </div>
        </div>
      )}

      {!isForced && (
        <>
          <Card className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="text-lg font-bold text-ink">Account</h2>
                <p className="text-xs text-ink-muted">
                  Read-only account identity and activity timestamps.
                </p>
              </div>
              <RoleBadge role={accountUser?.role} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="profile-email"
                label="Email address"
                hint="Email cannot be changed here"
              >
                <Input
                  type="email"
                  value={accountUser?.email || ''}
                  disabled
                  readOnly
                  className="bg-surface-muted text-ink-muted cursor-not-allowed"
                />
              </FormField>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface-muted/50 p-3.5 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted flex items-center gap-1">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Member Since
                  </p>
                  <p className="mt-1 font-semibold text-ink">
                    {accountUser?.createdAt ? formatDate(accountUser.createdAt) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    Last Login
                  </p>
                  <p className="mt-1 font-semibold text-ink">
                    {accountUser?.lastLoginAt
                      ? formatDateTime(accountUser.lastLoginAt)
                      : 'Current session'}
                  </p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="space-y-5">
            <div className="border-b border-border pb-3">
              <h2 className="text-lg font-bold text-ink">Personal Details</h2>
              <p className="text-xs text-ink-muted">
                Update how your name and phone number appear in the masjid portal.
              </p>
            </div>

            {detailsServerError && (
              <div
                role="alert"
                className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-900"
              >
                {detailsServerError}
              </div>
            )}

            <form
              onSubmit={handleDetailsSubmit(onSaveDetails)}
              className="space-y-4"
              noValidate
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="profile-name"
                  label="Full name"
                  required
                  error={detailsErrors.name?.message}
                >
                  <Input
                    type="text"
                    autoComplete="name"
                    {...registerDetails('name')}
                  />
                </FormField>

                <FormField
                  id="profile-phone"
                  label="Phone number"
                  hint="Optional — leave blank to clear"
                  error={detailsErrors.phone?.message}
                >
                  <Input
                    type="tel"
                    autoComplete="tel"
                    {...registerDetails('phone')}
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!detailsDirty || detailsSaving}
                  onClick={() => {
                    setDetailsServerError('');
                    resetDetails({
                      name: accountUser?.name || '',
                      phone: accountUser?.phone || '',
                    });
                  }}
                >
                  Reset
                </Button>
                <Button type="submit" disabled={!detailsDirty || detailsSaving}>
                  {detailsSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </Card>
        </>
      )}

      <Card className="space-y-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-bold text-ink">Change Password</h2>
          <p className="text-xs text-ink-muted">
            Changing your password signs out all other active sessions on other browsers or devices.
          </p>
        </div>

        {passwordServerError && (
          <div
            role="alert"
            className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-900"
          >
            {passwordServerError}
          </div>
        )}

        <form
          onSubmit={handlePasswordSubmit(onSubmitPassword)}
          className="space-y-4 max-w-xl"
          noValidate
        >
          <FormField
            id="profile-current-password"
            label="Current password"
            required
            error={passwordErrors.currentPassword?.message}
          >
            <PasswordInput
              autoComplete="current-password"
              {...registerPassword('currentPassword')}
            />
          </FormField>

          <FormField
            id="profile-new-password"
            label="New password"
            required
            error={passwordErrors.newPassword?.message}
          >
            <PasswordInput
              autoComplete="new-password"
              {...registerPassword('newPassword')}
            />
          </FormField>

          <ul
            aria-label="Password requirements"
            className="grid gap-1.5 sm:grid-cols-2 rounded-xl border border-border bg-surface-muted/60 p-3 text-xs"
          >
            {passwordRules.map((rule) => (
              <li
                key={rule.label}
                className={`flex items-center gap-2 ${
                  rule.met ? 'text-primary-800 font-medium' : 'text-ink-muted'
                }`}
              >
                {rule.met ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-primary-700" aria-hidden="true" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-border-strong" aria-hidden="true" />
                )}
                <span>{rule.label}</span>
              </li>
            ))}
          </ul>

          <FormField
            id="profile-confirm-password"
            label="Confirm new password"
            required
            error={passwordErrors.confirmPassword?.message}
          >
            <PasswordInput
              autoComplete="new-password"
              {...registerPassword('confirmPassword')}
            />
          </FormField>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={passwordSaving}>
              {passwordSaving ? 'Updating Password...' : 'Update Password'}
            </Button>
          </div>
        </form>
      </Card>

      <ConfirmModal
        open={blocker.state === 'blocked'}
        title="Unsaved profile changes"
        message="You have unsaved changes to your personal details. Leave without saving?"
        confirmLabel="Leave page"
        cancelLabel="Stay"
        variant="danger"
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default Profile;
