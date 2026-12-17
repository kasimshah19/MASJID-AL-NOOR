import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Circle } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { getDashboardPath } from '../../utils/roleRedirect.js';
import { getSafeRedirect } from '../../utils/safeRedirect.js';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import PasswordInput from '../../components/ui/PasswordInput.jsx';
import FormField from '../../components/ui/FormField.jsx';

// Mirrors backend registerSchema in server/src/validators/user.validator.js + confirmPassword match
const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(60, 'Name cannot exceed 60 characters'),
    email: z.string().trim().email('Please provide a valid email address'),
    phone: z.string().trim().max(30, 'Phone cannot exceed 30 characters').optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[a-zA-Z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

const Register = () => {
  useDocumentTitle('Create Account', { noIndex: true });
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');

  const {
    register: registerField,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const passwordValue = useWatch({ control, name: 'password', defaultValue: '' });
  const passwordRules = [
    { label: 'At least 8 characters', met: passwordValue.length >= 8 },
    { label: 'At least one letter', met: /[a-zA-Z]/.test(passwordValue) },
    { label: 'At least one number', met: /[0-9]/.test(passwordValue) },
  ];

  const fromLocation = location.state?.from;
  const rawFrom = fromLocation?.pathname
    ? `${fromLocation.pathname}${fromLocation.search || ''}${fromLocation.hash || ''}`
    : null;

  const onSubmit = async (values) => {
    setServerError('');

    try {
      // Never send role or confirmPassword
      const payload = {
        name: values.name,
        email: values.email,
        password: values.password,
        ...(values.phone ? { phone: values.phone } : {}),
      };
      const user = await registerUser(payload);
      const fallback = getDashboardPath(user?.role);
      const target = getSafeRedirect(rawFrom, fallback);
      navigate(target, { replace: true });
    } catch (err) {
      if (Array.isArray(err?.errors)) {
        for (const item of err.errors) {
          if (['name', 'email', 'phone', 'password'].includes(item?.field)) {
            setError(item.field, { type: 'server', message: item.message });
          }
        }
      }
      setServerError(err?.message || 'Unable to register. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-ink">Create account</h1>
        <p className="text-sm text-ink-muted">
          Public registration creates a Member account.
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-900"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          id="register-name"
          label="Full name"
          required
          error={errors.name?.message}
        >
          <Input
            type="text"
            autoFocus
            autoComplete="name"
            {...registerField('name')}
          />
        </FormField>

        <FormField
          id="register-email"
          label="Email address"
          required
          error={errors.email?.message}
        >
          <Input
            type="email"
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            {...registerField('email')}
          />
        </FormField>

        <FormField
          id="register-phone"
          label="Phone (optional)"
          error={errors.phone?.message}
        >
          <Input type="tel" autoComplete="tel" {...registerField('phone')} />
        </FormField>

        <div className="space-y-2">
          <FormField
            id="register-password"
            label="Password"
            required
            error={errors.password?.message}
          >
            <PasswordInput
              autoComplete="new-password"
              {...registerField('password')}
            />
          </FormField>

          <ul
            aria-label="Password requirements"
            className="space-y-1 rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
          >
            {passwordRules.map((rule) => (
              <li
                key={rule.label}
                className={`flex items-center gap-1.5 ${
                  rule.met ? 'text-success-800 font-medium' : 'text-ink-muted'
                }`}
              >
                {rule.met ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                )}
                <span>{rule.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <FormField
          id="register-confirm-password"
          label="Confirm password"
          required
          error={errors.confirmPassword?.message}
        >
          <PasswordInput
            autoComplete="new-password"
            {...registerField('confirmPassword')}
          />
        </FormField>

        <Button type="submit" loading={isSubmitting} className="w-full">
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </Button>
      </form>

      <p className="text-center text-sm text-ink-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-primary-700 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
};

export default Register;
