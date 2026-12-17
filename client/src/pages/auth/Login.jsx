import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import useAuth from '../../hooks/useAuth.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { getDashboardPath } from '../../utils/roleRedirect.js';
import { getSafeRedirect } from '../../utils/safeRedirect.js';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import PasswordInput from '../../components/ui/PasswordInput.jsx';
import FormField from '../../components/ui/FormField.jsx';

// Mirrors backend loginSchema in server/src/validators/user.validator.js
const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const Login = () => {
  useDocumentTitle('Sign in', { noIndex: true });
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');

  const {
    register: registerField,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const isExpiredSession = location.state?.reason === 'expired';
  const fromLocation = location.state?.from;
  const rawFrom = fromLocation?.pathname
    ? `${fromLocation.pathname}${fromLocation.search || ''}${fromLocation.hash || ''}`
    : null;

  const onSubmit = async (values) => {
    setServerError('');

    try {
      const user = await login(values);
      if (user?.mustChangePassword) {
        navigate('/dashboard/profile?force=1', { replace: true });
        return;
      }
      const fallback = getDashboardPath(user?.role);
      const target = getSafeRedirect(rawFrom, fallback);
      navigate(target, { replace: true });
    } catch (err) {
      if (Array.isArray(err?.errors)) {
        for (const item of err.errors) {
          if (item?.field === 'email' || item?.field === 'password') {
            setError(item.field, { type: 'server', message: item.message });
          }
        }
      }
      setServerError(err?.message || 'Unable to sign in. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-ink">Sign in</h1>
        <p className="text-sm text-ink-muted">Access your Masjid Al-Noor account.</p>
      </div>

      {isExpiredSession && !serverError && (
        <div
          role="status"
          className="rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-900"
        >
          Your session expired. Please log in again.
        </div>
      )}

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
          id="login-email"
          label="Email address"
          required
          error={errors.email?.message}
        >
          <Input
            type="email"
            autoFocus
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            {...registerField('email')}
          />
        </FormField>

        <FormField
          id="login-password"
          label="Password"
          required
          error={errors.password?.message}
        >
          <PasswordInput
            autoComplete="current-password"
            {...registerField('password')}
          />
        </FormField>

        <Button type="submit" loading={isSubmitting} className="w-full">
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>

      <p className="text-center text-sm text-ink-muted">
        New to Masjid Al-Noor?{' '}
        <Link to="/register" className="font-semibold text-primary-700 hover:underline">
          Create a Member account
        </Link>
      </p>
    </div>
  );
};

export default Login;
