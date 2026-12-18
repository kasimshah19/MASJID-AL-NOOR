import { screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PERMISSIONS, ROLES } from '../../config/permissions.js';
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

  it('allows multi-role user when ANY role or permission matches allowed list', () => {
    renderWithProviders(null, {
      user: { _id: '4', name: 'Multi', roles: [ROLES.AUDITOR, ROLES.IMAM, ROLES.MEMBER] },
      route: '/dashboard/imam',
      routes: (
        <Route
          element={
            <RoleRoute
              allowedRoles={[ROLES.IMAM, ROLES.ADMIN]}
              allowedAnyPermissions={[PERMISSIONS.PRAYERS_UPDATE, PERMISSIONS.SETTINGS_MANAGE]}
            />
          }
        >
          <Route path="/dashboard/imam" element={<div>Imam Panel</div>} />
        </Route>
      ),
    });

    expect(screen.getByText('Imam Panel')).toBeInTheDocument();
  });

  it('denies MEMBER and allows IMAM/ADMIN on PRAYERS_UPDATE permission route', () => {
    renderWithProviders(null, {
      user: { _id: '2', name: 'Member', role: ROLES.MEMBER },
      permissions: [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.PRAYERS_READ],
      route: '/dashboard/prayer-times',
      routes: (
        <Route element={<RoleRoute allowedPermissions={[PERMISSIONS.PRAYERS_UPDATE]} />}>
          <Route path="/dashboard/prayer-times" element={<div>Edit Prayer Times</div>} />
        </Route>
      ),
    });

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    expect(screen.queryByText('Edit Prayer Times')).not.toBeInTheDocument();
  });

  it('allows IMAM on PRAYERS_UPDATE permission route', () => {
    renderWithProviders(null, {
      user: { _id: '3', name: 'Imam', role: ROLES.IMAM },
      permissions: [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.PRAYERS_UPDATE],
      route: '/dashboard/prayer-times',
      routes: (
        <Route element={<RoleRoute allowedPermissions={[PERMISSIONS.PRAYERS_UPDATE]} />}>
          <Route path="/dashboard/prayer-times" element={<div>Edit Prayer Times</div>} />
        </Route>
      ),
    });

    expect(screen.getByText('Edit Prayer Times')).toBeInTheDocument();
  });

  it('allows ADMIN and denies IMAM/MEMBER on SETTINGS_MANAGE permission route', () => {
    renderWithProviders(null, {
      user: { _id: '1', name: 'Admin', role: ROLES.ADMIN },
      permissions: [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.SETTINGS_MANAGE],
      route: '/dashboard/settings',
      routes: (
        <Route element={<RoleRoute allowedPermissions={[PERMISSIONS.SETTINGS_MANAGE]} />}>
          <Route path="/dashboard/settings" element={<div>Settings Form</div>} />
        </Route>
      ),
    });

    expect(screen.getByText('Settings Form')).toBeInTheDocument();

    renderWithProviders(null, {
      user: { _id: '3', name: 'Imam', role: ROLES.IMAM },
      permissions: [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.PRAYERS_UPDATE],
      route: '/dashboard/settings',
      routes: (
        <Route element={<RoleRoute allowedPermissions={[PERMISSIONS.SETTINGS_MANAGE]} />}>
          <Route path="/dashboard/settings" element={<div>Settings Form</div>} />
        </Route>
      ),
    });

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
  });
});
