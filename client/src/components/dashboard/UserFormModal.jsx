import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ROLES, ROLE_VALUES } from '../../config/permissions.js';
import Modal from '../ui/Modal.jsx';
import FormField from '../ui/FormField.jsx';
import Input from '../ui/Input.jsx';
import Select from '../ui/Select.jsx';
import Button from '../ui/Button.jsx';

const createSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(60, 'Name cannot exceed 60 characters'),
  email: z.string().trim().email('Please provide a valid email address'),
  role: z.enum(ROLE_VALUES),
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
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(isCreate ? createSchema : editSchema),
    defaultValues: isCreate
      ? { name: '', email: '', role: ROLES.MEMBER, phone: '' }
      : { name: initialUser?.name || '', phone: initialUser?.phone || '' },
  });

  const submitForm = async (values) => {
    setServerError('');
    try {
      const payload = isCreate
        ? {
            name: values.name,
            email: values.email,
            role: values.role,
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

          <FormField
            id="admin-user-role"
            label="Role"
            required
            error={errors.role?.message}
          >
            <Select {...register('role')}>
              {ROLE_VALUES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </FormField>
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
