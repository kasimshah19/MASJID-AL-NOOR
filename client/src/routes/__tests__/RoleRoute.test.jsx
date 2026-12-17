import { screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../../config/permissions.js';
import { renderWithProviders } from '../../test/test-utils.jsx';
import RoleRoute from '../RoleRoute.jsx';

describe('RoleRoute', () => {
  it('renders child when role is allowed', () => {
    renderWithProviders(null, {
      user: { _id: '1', name: 'Admin', role: ROLES.ADMIN },
      route: '/dashboard/admin',
      routes: (
        <Route element={<RoleRoute allowedRoles={[ROLES.ADMIN]} />}>
          <Route path="/dashboard/admin" element={<div>Admin Panel</div>} />
        </Route>
      ),
    });

    expect(screen.getByText('Admin Panel')).toBeInTheDocument();
  });

  it('renders Forbidden page in place (no redirect) when role is disallowed', () => {
    renderWithProviders(null, {
      user: { _id: '2', name: 'Member', role: ROLES.MEMBER },
      route: '/dashboard/admin',
      routes: (
        <>
          <Route element={<RoleRoute allowedRoles={[ROLES.ADMIN]} />}>
            <Route path="/dashboard/admin" element={<div>Admin Panel</div>} />
          </Route>
          <Route path="/dashboard/member" element={<div>Member Dashboard</div>} />
        </>
      ),
    });

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    expect(screen.queryByText('Admin Panel')).not.toBeInTheDocument();
    expect(screen.queryByText('Member Dashboard')).not.toBeInTheDocument();
  });

  it('allows ADMIN on IMAM-or-ADMIN routes', () => {
    renderWithProviders(null, {
      user: { _id: '1', name: 'Admin', role: ROLES.ADMIN },
      route: '/dashboard/imam',
      routes: (
        <Route element={<RoleRoute allowedRoles={[ROLES.IMAM, ROLES.ADMIN]} />}>
          <Route path="/dashboard/imam" element={<div>Imam Panel</div>} />
        </Route>
      ),
    });

    expect(screen.getByText('Imam Panel')).toBeInTheDocument();
  });
});
