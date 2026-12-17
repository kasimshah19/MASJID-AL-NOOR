import { screen } from '@testing-library/react';
import { Route, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../../config/permissions.js';
import { renderWithProviders } from '../../test/test-utils.jsx';
import ProtectedRoute from '../ProtectedRoute.jsx';

const LoginProbe = () => {
  const location = useLocation();
  return (
    <div>
      <span>Login Page</span>
      <span data-testid="from-path">{location.state?.from?.pathname}</span>
    </div>
  );
};

describe('ProtectedRoute', () => {
  it('shows Spinner while auth state is loading', () => {
    renderWithProviders(null, {
      loading: true,
      route: '/dashboard/member',
      routes: (
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard/member" element={<div>Secret Dashboard</div>} />
        </Route>
      ),
    });

    expect(screen.getByRole('status')).toHaveTextContent(/checking authentication/i);
  });

  it('redirects guests to /login and preserves original location in router state', () => {
    renderWithProviders(null, {
      user: null,
      route: '/dashboard/member',
      routes: (
        <>
          <Route path="/login" element={<LoginProbe />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard/member" element={<div>Secret Dashboard</div>} />
          </Route>
        </>
      ),
    });

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.getByTestId('from-path')).toHaveTextContent('/dashboard/member');
  });

  it('renders child route when user is authenticated', () => {
    renderWithProviders(null, {
      user: { _id: '1', name: 'Member', role: ROLES.MEMBER },
      route: '/dashboard/member',
      routes: (
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard/member" element={<div>Secret Dashboard</div>} />
        </Route>
      ),
    });

    expect(screen.getByText('Secret Dashboard')).toBeInTheDocument();
  });
});
