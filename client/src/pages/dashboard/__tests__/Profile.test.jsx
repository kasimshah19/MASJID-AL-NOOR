import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../../../config/permissions.js';
import AuthContext from '../../../context/authContext.js';
import { createMockAuthValue } from '../../../test/test-utils.jsx';
import DashboardLayout from '../../../layouts/DashboardLayout.jsx';
import * as profileApi from '../../../api/profile.api.js';
import Profile from '../Profile.jsx';

vi.mock('../../../api/profile.api.js', () => ({
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
  changePassword: vi.fn(),
}));

const BASE_USER = {
  _id: 'u-1',
  name: 'Br. Tariq',
  email: 'tariq@masjidalnoor.com',
  phone: '+91 98765 11111',
  role: ROLES.IMAM,
  mustChangePassword: false,
  createdAt: '2026-10-01T10:00:00.000Z',
  lastLoginAt: '2026-12-17T08:00:00.000Z',
};

const renderProfilePage = ({ user = BASE_USER, route = '/dashboard/profile', authOverrides = {} } = {}) => {
  const router = createMemoryRouter(
    [
      {
        path: '/dashboard',
        element: <DashboardLayout />,
        children: [
          { path: 'profile', element: <Profile /> },
          { path: 'imam', element: <div>Imam Dashboard Target</div> },
          { path: 'member', element: <div>Member Dashboard Target</div> },
        ],
      },
    ],
    { initialEntries: [route] }
  );

  const Harness = () => {
    const [activeUser, setActiveUser] = useState(user);
    const updateUserSpy = vi.fn((next) => {
      setActiveUser((prev) => (prev ? { ...prev, ...next } : next));
      authOverrides.updateUserLocally?.(next);
    });
    const authValue = createMockAuthValue({
      user: activeUser,
      authOverrides: {
        ...authOverrides,
        updateUserLocally: updateUserSpy,
      },
    });
    return (
      <AuthContext.Provider value={authValue}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    );
  };

  return {
    router,
    ...render(<Harness />),
  };
};

describe('Profile page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    profileApi.getProfile.mockResolvedValue(BASE_USER);
  });

  it('shows read-only email, tracks dirty details, sends only changed fields, and maps API errors', async () => {
    const updateUserLocally = vi.fn();
    profileApi.updateProfile.mockResolvedValueOnce({
      ...BASE_USER,
      name: 'Imam Tariq',
    });

    renderProfilePage({ authOverrides: { updateUserLocally } });

    const emailInput = await screen.findByLabelText(/Email address/i);
    expect(emailInput).toBeDisabled();
    expect(screen.getByText(/Email cannot be changed here/i)).toBeInTheDocument();

    const saveBtn = screen.getByRole('button', { name: /Save Changes/i });
    expect(saveBtn).toBeDisabled();

    const nameInput = screen.getByLabelText(/Full name/i);
    fireEvent.change(nameInput, { target: { value: 'A' } });
    fireEvent.click(saveBtn);
    expect(
      await screen.findByText(/Name must be at least 2 characters/i)
    ).toBeInTheDocument();
    expect(profileApi.updateProfile).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: 'Imam Tariq' } });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(profileApi.updateProfile).toHaveBeenCalledWith({
        name: 'Imam Tariq',
      });
    });
    expect(updateUserLocally).toHaveBeenCalled();
    expect(await screen.findByText(/Profile updated successfully/i)).toBeInTheDocument();

    // Server field validation mapping
    profileApi.updateProfile.mockRejectedValueOnce({
      message: 'Validation failed',
      errors: [{ field: 'phone', message: 'Invalid phone number format' }],
    });
    fireEvent.change(screen.getByLabelText(/Phone number/i), {
      target: { value: '+91 999' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    expect(await screen.findByText(/Invalid phone number format/i)).toBeInTheDocument();
  });

  it('validates password checklist, mismatch, same-as-current, maps currentPassword error without logout, and resets on success', async () => {
    const logout = vi.fn();
    renderProfilePage({ authOverrides: { logout } });
    await screen.findByLabelText(/Email address/i);

    const currInput = screen.getByLabelText(/Current password/i);
    const newInput = screen.getByLabelText(/^New password/i);
    const confirmInput = screen.getByLabelText(/Confirm new password/i);

    // Same as current + mismatch
    fireEvent.change(currInput, { target: { value: 'SamePass123' } });
    fireEvent.change(newInput, { target: { value: 'SamePass123' } });
    fireEvent.change(confirmInput, { target: { value: 'Different123' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    expect(
      await screen.findByText(/New password must be different from current password/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Passwords do not match/i)).toBeInTheDocument();

    // Wrong current password mapped inline without logout
    profileApi.changePassword.mockRejectedValueOnce({
      status: 400,
      message: 'Validation failed',
      errors: [{ field: 'currentPassword', message: 'Current password is incorrect' }],
    });
    fireEvent.change(currInput, { target: { value: 'WrongCurrent1' } });
    fireEvent.change(newInput, { target: { value: 'StrongNew99!' } });
    fireEvent.change(confirmInput, { target: { value: 'StrongNew99!' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    expect(await screen.findByText(/Current password is incorrect/i)).toBeInTheDocument();
    expect(logout).not.toHaveBeenCalled();

    // Successful change resets inputs & shows multi-device toast
    profileApi.changePassword.mockResolvedValueOnce({
      success: true,
      message: 'Password updated',
      data: { user: BASE_USER },
    });
    fireEvent.change(currInput, { target: { value: 'OldPass123!' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    expect(
      await screen.findByText(/Password updated\. Other devices have been logged out\./i)
    ).toBeInTheDocument();
    expect(currInput.value).toBe('');
    expect(newInput.value).toBe('');
  });

  it('locks navigation in forced mode and redirects to role dashboard after password update', async () => {
    const updateUserLocally = vi.fn();
    const forcedUser = { ...BASE_USER, mustChangePassword: true };
    profileApi.changePassword.mockResolvedValueOnce({
      success: true,
      message: 'Password updated',
      data: { user: { ...forcedUser, mustChangePassword: false } },
    });

    renderProfilePage({
      user: forcedUser,
      route: '/dashboard/profile?force=1',
      authOverrides: { updateUserLocally },
    });

    expect(screen.getByText(/Please set a new password to continue/i)).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /Dashboard navigation/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Email address/i)).not.toBeInTheDocument();
    expect(profileApi.getProfile).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Current password/i), {
      target: { value: 'TempPass12!' },
    });
    fireEvent.change(screen.getByLabelText(/^New password/i), {
      target: { value: 'Permanent99!' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm new password/i), {
      target: { value: 'Permanent99!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    await waitFor(() => {
      expect(screen.getByText('Imam Dashboard Target')).toBeInTheDocument();
    });
    expect(updateUserLocally).toHaveBeenCalledWith({
      ...forcedUser,
      mustChangePassword: false,
    });
  });
});
