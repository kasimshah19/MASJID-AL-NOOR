import { screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLES } from '../../../../config/permissions.js';
import { renderWithProviders } from '../../../../test/test-utils.jsx';
import RoleRoute from '../../../../routes/RoleRoute.jsx';
import * as rolesApi from '../../../../api/roles.api.js';
import AdminRoles from '../AdminRoles.jsx';

vi.mock('../../../../api/roles.api.js', () => ({
  getRoles: vi.fn(),
}));

describe('AdminRoles page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rolesApi.getRoles.mockResolvedValue([
      {
        key: ROLES.ADMIN,
        name: 'Administrator',
        description: 'Full access',
        priority: 10,
        userCount: 1,
        permissions: [PERMISSIONS.ROLES_READ, PERMISSIONS.PRAYERS_READ],
      },
      {
        key: ROLES.MEMBER,
        name: 'Member',
        description: 'Base role',
        priority: 100,
        userCount: 12,
        permissions: [PERMISSIONS.PRAYERS_READ],
      },
    ]);
  });

  it('renders role summary cards and read-only permission matrix from API data', async () => {
    renderWithProviders(<AdminRoles />, {
      user: { _id: 'a1', name: 'Admin', roles: [ROLES.ADMIN, ROLES.MEMBER] },
    });

    expect(await screen.findByText('Administrator')).toBeInTheDocument();
    expect(screen.getByText('12 users')).toBeInTheDocument();
    expect(screen.getByText('roles.read')).toBeInTheDocument();
    expect(screen.getByText('prayers.read')).toBeInTheDocument();
    expect(
      screen.getByText(/Role permissions are managed in code in this version/i)
    ).toBeInTheDocument();
  });

  it('renders Forbidden in place for non-admins lacking roles.read', () => {
    renderWithProviders(null, {
      user: { _id: 'i1', name: 'Imam', roles: [ROLES.IMAM, ROLES.MEMBER] },
      route: '/dashboard/admin/roles',
      routes: (
        <Route element={<RoleRoute allowedPermissions={[PERMISSIONS.ROLES_READ]} />}>
          <Route path="/dashboard/admin/roles" element={<AdminRoles />} />
        </Route>
      ),
    });

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
  });
});
