import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../../../../config/permissions.js';
import { renderWithProviders } from '../../../../test/test-utils.jsx';
import RoleRoute from '../../../../routes/RoleRoute.jsx';
import * as usersApi from '../../../../api/users.api.js';
import AdminUsers from '../AdminUsers.jsx';
import AdminUserDetail from '../AdminUserDetail.jsx';

vi.mock('../../../../api/users.api.js', () => ({
  getUsers: vi.fn(),
  getUserStats: vi.fn(),
  getUserById: vi.fn(),
  createUser: vi.fn(),
  updateUserDetails: vi.fn(),
  updateUserRole: vi.fn(),
  updateUserStatus: vi.fn(),
  resetUserPassword: vi.fn(),
}));

const ADMIN_USER = {
  _id: 'admin-1',
  name: 'Masjid Admin',
  email: 'admin@masjidalnoor.com',
  role: ROLES.ADMIN,
  isActive: true,
  mustChangePassword: false,
  createdAt: '2026-09-01T10:00:00.000Z',
};

const TARGET_USER = {
  _id: 'member-2',
  name: 'Br. Bilal',
  email: 'bilal@masjidalnoor.com',
  role: ROLES.MEMBER,
  isActive: true,
  mustChangePassword: false,
  createdAt: '2026-10-05T10:00:00.000Z',
  lastLoginAt: '2026-12-10T10:00:00.000Z',
};

const LocationSearchProbe = () => {
  const { search } = useLocation();
  return <div data-testid="location-search">{search}</div>;
};

describe('AdminUsers & UserDetail management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    usersApi.getUsers.mockResolvedValue({
      data: [ADMIN_USER, TARGET_USER],
      pagination: { page: 1, totalPages: 1, total: 2 },
    });
  });

  it('creates a user without sending a password key and enforces copy acknowledgment before closing TempPasswordModal', async () => {
    usersApi.createUser.mockResolvedValueOnce({
      user: {
        _id: 'new-3',
        name: 'New Imam',
        email: 'newimam@masjidalnoor.com',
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
    fireEvent.change(screen.getByLabelText(/Role \*/i), {
      target: { value: ROLES.IMAM },
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(usersApi.createUser).toHaveBeenCalledWith({
        name: 'New Imam',
        email: 'newimam@masjidalnoor.com',
        role: ROLES.IMAM,
      });
    });
    expect('password' in usersApi.createUser.mock.calls[0][0]).toBe(false);

    // One-time temporary password modal
    expect(await screen.findByText('Temp#Pass98!')).toBeInTheDocument();
    const closeBtn = screen.getByRole('button', { name: /^Close$/i });
    expect(closeBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Copy/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Temp#Pass98!');
    expect(await screen.findByText(/Copied/i)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/I have copied it/i));
    expect(closeBtn).toBeEnabled();
    fireEvent.click(closeBtn);

    await waitFor(() => {
      expect(screen.queryByText('Temp#Pass98!')).not.toBeInTheDocument();
    });
  });

  it('syncs sort/filters to URL, disables self-targeted actions, and confirms Reset Password', async () => {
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

    // Self actions disabled
    expect(
      screen.getAllByLabelText(/Change role for Masjid Admin/i)[0]
    ).toBeDisabled();
    expect(
      screen.getAllByLabelText(/Reset password for Masjid Admin/i)[0]
    ).toBeDisabled();

    // Sort & Role filter sync to URL
    fireEvent.change(screen.getByLabelText(/^Role$/i), {
      target: { value: ROLES.IMAM },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sort by Name/i }));

    await waitFor(() => {
      const searchStr = screen.getByTestId('location-search').textContent;
      expect(searchStr).toContain('role=IMAM');
      expect(searchStr).toContain('sort=name');
    });

    // Reset password requires confirmation first
    fireEvent.click(screen.getAllByLabelText(/Reset password for Br\. Bilal/i)[0]);
    expect(await screen.findByText(/Reset User Password/i)).toBeInTheDocument();
    expect(usersApi.resetUserPassword).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Confirm/i }));
    await waitFor(() => {
      expect(usersApi.resetUserPassword).toHaveBeenCalledWith('member-2');
    });
    expect(await screen.findByText('Reset#Key45!')).toBeInTheDocument();
  });

  it('blocks MEMBER and IMAM from user detail route with Forbidden in place', () => {
    for (const disallowedRole of [ROLES.MEMBER, ROLES.IMAM]) {
      const { unmount } = renderWithProviders(null, {
        user: { _id: 'u-x', name: 'Non Admin', role: disallowedRole },
        route: '/dashboard/admin/users/member-2',
        routes: (
          <Route element={<RoleRoute allowedRoles={[ROLES.ADMIN]} />}>
            <Route path="/dashboard/admin/users/:id" element={<AdminUserDetail />} />
          </Route>
        ),
      });

      expect(screen.getByText(/403 Forbidden/i)).toBeInTheDocument();
      unmount();
    }
  });
});
