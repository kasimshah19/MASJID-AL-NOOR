import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLES } from '../../../../config/permissions.js';
import { renderWithProviders } from '../../../../test/test-utils.jsx';
import RoleRoute from '../../../../routes/RoleRoute.jsx';
import * as usersApi from '../../../../api/users.api.js';
import * as rolesApi from '../../../../api/roles.api.js';
import AdminUsers from '../AdminUsers.jsx';
import AdminUserDetail from '../AdminUserDetail.jsx';

vi.mock('../../../../api/users.api.js', () => ({
  getUsers: vi.fn(),
  getUserStats: vi.fn(),
  getUserById: vi.fn(),
  createUser: vi.fn(),
  updateUserDetails: vi.fn(),
  updateUserRoles: vi.fn(),
  updateUserStatus: vi.fn(),
  resetUserPassword: vi.fn(),
}));

vi.mock('../../../../api/roles.api.js', () => ({
  getRoles: vi.fn(),
}));

const SAMPLE_ROLES = [
  {
    key: ROLES.ADMIN,
    name: 'Administrator',
    description: 'Full access',
    priority: 10,
    permissions: Object.values(PERMISSIONS),
  },
  {
    key: ROLES.IMAM,
    name: 'Imam',
    description: 'Manages prayers and announcements',
    priority: 20,
    permissions: [
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.PRAYERS_UPDATE,
      PERMISSIONS.ANNOUNCEMENTS_CREATE,
    ],
  },
  {
    key: ROLES.TREASURER,
    name: 'Treasurer',
    description: 'Finance skeleton',
    priority: 40,
    permissions: [PERMISSIONS.DASHBOARD_VIEW],
  },
  {
    key: ROLES.MEMBER,
    name: 'Member',
    description: 'Base role',
    priority: 100,
    permissions: [PERMISSIONS.DASHBOARD_VIEW],
  },
];

const ADMIN_USER = {
  _id: 'admin-1',
  name: 'Masjid Admin',
  email: 'admin@masjidalnoor.com',
  roles: [ROLES.ADMIN, ROLES.MEMBER],
  role: ROLES.ADMIN,
  isActive: true,
  mustChangePassword: false,
  createdAt: '2026-09-01T10:00:00.000Z',
};

const TARGET_USER = {
  _id: 'member-2',
  name: 'Br. Bilal',
  email: 'bilal@masjidalnoor.com',
  roles: [ROLES.IMAM, ROLES.MEMBER],
  role: ROLES.IMAM,
  isActive: true,
  mustChangePassword: false,
  createdAt: '2026-10-05T10:00:00.000Z',
  lastLoginAt: '2026-12-10T10:00:00.000Z',
};

const LocationSearchProbe = () => {
  const { search } = useLocation();
  return <div data-testid="location-search">{search}</div>;
};

describe('AdminUsers & UserDetail multi-role management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    usersApi.getUsers.mockResolvedValue({
      data: [ADMIN_USER, TARGET_USER],
      pagination: { page: 1, totalPages: 1, total: 2 },
    });
    rolesApi.getRoles.mockResolvedValue(SAMPLE_ROLES);
  });

  it('creates a user with roles[] (no password key) and enforces TempPasswordModal acknowledgment', async () => {
    usersApi.createUser.mockResolvedValueOnce({
      user: {
        _id: 'new-3',
        name: 'New Imam',
        email: 'newimam@masjidalnoor.com',
        roles: [ROLES.IMAM, ROLES.MEMBER],
        role: ROLES.IMAM,
        isActive: true,
        mustChangePassword: true,
      },
      temporaryPassword: 'Temp#Pass98!',
    });

    renderWithProviders(<AdminUsers />, {
      user: ADMIN_USER,
      route: '/dashboard/admin/users',
    });

    await screen.findAllByText('Br. Bilal');
    fireEvent.click(screen.getByRole('button', { name: /Add User/i }));

    const submitBtn = screen.getByRole('button', { name: /Create User/i });
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText(/Name must be at least 2 characters/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: 'New Imam' },
    });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'newimam@masjidalnoor.com' },
    });
    expect(screen.getByLabelText('Member')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Imam'));
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(usersApi.createUser).toHaveBeenCalledWith({
        name: 'New Imam',
        email: 'newimam@masjidalnoor.com',
        roles: [ROLES.MEMBER, ROLES.IMAM],
      });
    });
    expect('password' in usersApi.createUser.mock.calls[0][0]).toBe(false);

    expect(await screen.findByText('Temp#Pass98!')).toBeInTheDocument();
    const closeBtn = screen.getByRole('button', { name: /^Close$/i });
    expect(closeBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Copy/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Temp#Pass98!');

    fireEvent.click(screen.getByLabelText(/I have copied it/i));
    expect(closeBtn).toBeEnabled();
    fireEvent.click(closeBtn);
  });

  it('opens Manage Roles modal, locks MEMBER, computes permission union, shows confirmation, and calls PUT /users/:id/roles', async () => {
    usersApi.updateUserRoles.mockResolvedValueOnce({
      ...TARGET_USER,
      roles: [ROLES.IMAM, ROLES.TREASURER, ROLES.MEMBER],
    });

    renderWithProviders(<AdminUsers />, {
      user: ADMIN_USER,
      route: '/dashboard/admin/users',
    });

    await screen.findAllByText('Br. Bilal');

    // Own row Manage roles disabled
    expect(
      screen.getAllByLabelText(/Manage roles for Masjid Admin/i)[0]
    ).toBeDisabled();

    fireEvent.click(screen.getAllByLabelText(/Manage roles for Br\. Bilal/i)[0]);

    expect(await screen.findByText('Base role, always included')).toBeInTheDocument();
    const memberCheckbox = screen.getByRole('checkbox', { name: 'Member' });
    expect(memberCheckbox).toBeChecked();
    expect(memberCheckbox).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Treasurer' }));
    expect(screen.getByText(PERMISSIONS.PRAYERS_UPDATE)).toBeInTheDocument();
    expect(
      screen.getByText(/from/i).parentElement.textContent
    ).toContain('[IMAM, TREASURER, MEMBER]');

    fireEvent.click(screen.getByRole('button', { name: 'Save Roles' }));
    await waitFor(() => {
      expect(usersApi.updateUserRoles).toHaveBeenCalledWith('member-2', [
        ROLES.IMAM,
        ROLES.TREASURER,
        ROLES.MEMBER,
      ]);
    });
  });

  it('syncs sort/filters to URL, disables self actions, and confirms Reset Password', async () => {
    usersApi.resetUserPassword.mockResolvedValueOnce({
      temporaryPassword: 'Reset#Key45!',
      user: { ...TARGET_USER, mustChangePassword: true },
    });

    renderWithProviders(
      <>
        <LocationSearchProbe />
        <AdminUsers />
      </>,
      {
        user: ADMIN_USER,
        route: '/dashboard/admin/users',
      }
    );

    await screen.findAllByText('Br. Bilal');
    expect(
      screen.getAllByLabelText(/Reset password for Masjid Admin/i)[0]
    ).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/^Role$/i), {
      target: { value: ROLES.IMAM },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sort by Name/i }));

    await waitFor(() => {
      const searchStr = screen.getByTestId('location-search').textContent;
      expect(searchStr).toContain('role=IMAM');
      expect(searchStr).toContain('sort=name');
    });

    fireEvent.click(screen.getAllByLabelText(/Reset password for Br\. Bilal/i)[0]);
    expect(await screen.findByText(/Reset User Password/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Confirm/i }));

    await waitFor(() => {
      expect(usersApi.resetUserPassword).toHaveBeenCalledWith('member-2');
    });
    expect(await screen.findByText('Reset#Key45!')).toBeInTheDocument();
  });

  it('blocks MEMBER and IMAM from user detail route with Forbidden in place', () => {
    for (const disallowedRole of [ROLES.MEMBER, ROLES.IMAM]) {
      const { unmount } = renderWithProviders(null, {
        user: { _id: 'u-x', name: 'Non Admin', roles: [disallowedRole, ROLES.MEMBER] },
        route: '/dashboard/admin/users/member-2',
        routes: (
          <Route element={<RoleRoute allowedPermissions={[PERMISSIONS.USERS_READ]} />}>
            <Route path="/dashboard/admin/users/:id" element={<AdminUserDetail />} />
          </Route>
        ),
      });

      expect(screen.getByText(/403 Forbidden/i)).toBeInTheDocument();
      unmount();
    }
  });
});
