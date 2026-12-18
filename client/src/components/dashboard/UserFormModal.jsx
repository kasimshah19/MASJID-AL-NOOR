import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ROLE_LABELS, ROLES, ROLE_VALUES } from '../../config/permissions.js';
import Modal from '../ui/Modal.jsx';
import FormField from '../ui/FormField.jsx';
import Input from '../ui/Input.jsx';
import Button from '../ui/Button.jsx';

const createSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(60, 'Name cannot exceed 60 characters'),
  email: z.string().trim().email('Please provide a valid email address'),
  roles: z.array(z.enum(ROLE_VALUES)).min(1, 'At least one role is required'),
  phone: z.string().trim().max(30, 'Phone cannot exceed 30 characters'),
});

const editSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(60, 'Name cannot exceed 60 characters'),
  phone: z.string().trim().max(30, 'Phone cannot exceed 30 characters'),
});

const UserFormContent = ({ isCreate, initialUser, onClose, onSubmit }) => {
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(isCreate ? createSchema : editSchema),
    defaultValues: isCreate
      ? { name: '', email: '', roles: [ROLES.MEMBER], phone: '' }
      : { name: initialUser?.name || '', phone: initialUser?.phone || '' },
  });

  const watchedRoles = useWatch({ control, name: 'roles' });
  const selectedRoles = watchedRoles || [ROLES.MEMBER];

  const handleToggleCreateRole = (roleKey) => {
    if (roleKey === ROLES.MEMBER) return;
    const next = selectedRoles.includes(roleKey)
      ? selectedRoles.filter((r) => r !== roleKey)
      : [...selectedRoles, roleKey];
    if (!next.includes(ROLES.MEMBER)) {
      next.push(ROLES.MEMBER);
    }
    setValue('roles', next, { shouldDirty: true, shouldValidate: true });
  };

  const submitForm = async (values) => {
    setServerError('');
    try {
      const payload = isCreate
        ? {
            name: values.name,
            email: values.email,
            roles: values.roles.includes(ROLES.MEMBER)
              ? values.roles
              : [...values.roles, ROLES.MEMBER],
            ...(values.phone ? { phone: values.phone } : {}),
          }
        : {
            name: values.name,
            phone: values.phone,
          };

      await onSubmit(payload);
    } catch (err) {
      if (Array.isArray(err?.errors)) {
        for (const item of err.errors) {
          if (item?.field) {
            setError(item.field, { type: 'server', message: item.message });
          }
        }
      }
      setServerError(err?.message || 'Unable to save user. Please try again.');
    }
  };

  return (
    <form onSubmit={handleSubmit(submitForm)} className="space-y-4" noValidate>
      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-900"
        >
          {serverError}
        </div>
      )}

      <FormField
        id="admin-user-name"
        label="Full name"
        required
        error={errors.name?.message}
      >
        <Input type="text" autoFocus {...register('name')} />
      </FormField>

      {isCreate && (
        <>
          <FormField
            id="admin-user-email"
            label="Email address"
            required
            error={errors.email?.message}
          >
            <Input type="email" {...register('email')} />
          </FormField>

          <div className="space-y-1.5">
            <p className="block text-sm font-medium text-ink">
              Roles <span className="text-danger-700">*</span>
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ROLE_VALUES.map((roleKey) => {
                const isMember = roleKey === ROLES.MEMBER;
                const checked = isMember || selectedRoles.includes(roleKey);
                return (
                  <label
                    key={roleKey}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium ${
                      isMember
                        ? 'border-border bg-surface-muted/70 text-ink-muted cursor-not-allowed'
                        : checked
                          ? 'border-primary-300 bg-primary-50/60 text-ink cursor-pointer'
                          : 'border-border text-ink hover:bg-surface-muted/40 cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isMember || isSubmitting}
                      onChange={() => handleToggleCreateRole(roleKey)}
                      aria-label={ROLE_LABELS[roleKey] || roleKey}
                      className="h-3.5 w-3.5 rounded border-border-strong text-primary-700 focus:ring-primary-600"
                    />
                    <span className="truncate">
                      {ROLE_LABELS[roleKey] || roleKey}
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="text-xs text-ink-muted">
              Member is the base role and is always included.
            </p>
            {errors.roles?.message && (
              <p role="alert" className="text-xs text-danger-700">
                {errors.roles.message}
              </p>
            )}
          </div>
        </>
      )}

      <FormField
        id="admin-user-phone"
        label="Phone (optional)"
        error={errors.phone?.message}
      >
        <Input type="tel" {...register('phone')} />
      </FormField>

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="ghost"
          disabled={isSubmitting}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || (!isCreate && !isDirty)}
        >
          {isSubmitting
            ? isCreate
              ? 'Creating...'
              : 'Saving...'
            : isCreate
              ? 'Create User'
              : 'Save Changes'}
        </Button>
      </div>
    </form>
  );
};

/**
 * Shared create/edit user modal used on AdminUsers and AdminUserDetail.
 */
const UserFormModal = ({
  open,
  mode = 'create',
  initialUser = null,
  onClose,
  onSubmit,
}) => {
  const isCreate = mode === 'create';

  return (
    <Modal
      open={open}
      title={isCreate ? 'Add User' : 'Edit User Details'}
      onClose={onClose}
    >
      <UserFormContent
        key={`${mode}-${initialUser?._id || 'new'}-${open}`}
        isCreate={isCreate}
        initialUser={initialUser}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    </Modal>
  );
};

export default UserFormModal;
