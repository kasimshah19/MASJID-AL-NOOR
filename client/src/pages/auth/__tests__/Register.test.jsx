import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ROLES } from '../../../config/permissions.js';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import Register from '../Register.jsx';

describe('Register form', () => {
  it('shows weak password validation error', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);

    await user.type(screen.getByLabelText(/full name/i), 'Ahmed Ali');
    await user.type(screen.getByLabelText(/email address/i), 'ahmed@example.com');
    await user.type(
      screen.getByLabelText(/^password/i, { selector: 'input' }),
      'weak'
    );
    await user.type(screen.getByLabelText(/confirm password/i), 'weak');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByText(/password must be at least 8 characters/i)
    ).toBeInTheDocument();
  });

  it('shows mismatched passwords error', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);

    await user.type(screen.getByLabelText(/full name/i), 'Ahmed Ali');
    await user.type(screen.getByLabelText(/email address/i), 'ahmed@example.com');
    await user.type(
      screen.getByLabelText(/^password/i, { selector: 'input' }),
      'Password123'
    );
    await user.type(screen.getByLabelText(/confirm password/i), 'Password999');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
  });

  it('submits payload without any role key and redirects to member dashboard', async () => {
    const user = userEvent.setup();
    const registerMock = vi.fn().mockResolvedValue({
      _id: '2',
      name: 'Ahmed Ali',
      role: ROLES.MEMBER,
    });

    renderWithProviders(null, {
      route: '/register',
      authOverrides: { register: registerMock },
      routes: (
        <>
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard/member" element={<div>Member Dashboard Target</div>} />
        </>
      ),
    });

    await user.type(screen.getByLabelText(/full name/i), 'Ahmed Ali');
    await user.type(screen.getByLabelText(/email address/i), 'ahmed@example.com');
    await user.type(
      screen.getByLabelText(/^password/i, { selector: 'input' }),
      'Password123'
    );
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(registerMock).toHaveBeenCalledTimes(1);
    });

    const submittedPayload = registerMock.mock.calls[0][0];
    expect(submittedPayload).not.toHaveProperty('role');
    expect(submittedPayload).not.toHaveProperty('confirmPassword');
    expect(submittedPayload).toEqual({
      name: 'Ahmed Ali',
      email: 'ahmed@example.com',
      password: 'Password123',
    });

    expect(await screen.findByText('Member Dashboard Target')).toBeInTheDocument();
  });
});
