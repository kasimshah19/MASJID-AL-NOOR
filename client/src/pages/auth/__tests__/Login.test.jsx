import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ROLES } from '../../../config/permissions.js';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import Login from '../Login.jsx';

describe('Login form', () => {
  it('shows inline validation errors on empty submit', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />);

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByText(/please provide a valid email address/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
  });

  it('shows API 401 error banner on invalid credentials', async () => {
    const user = userEvent.setup();
    const loginMock = vi.fn().mockRejectedValue({
      status: 401,
      message: 'Invalid email or password',
      errors: [],
    });

    renderWithProviders(<Login />, {
      authOverrides: { login: loginMock },
    });

    await user.type(screen.getByLabelText(/email address/i), 'test@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'WrongPass1');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid email or password'
    );
  });

  it('redirects to the user dashboard by role on successful login', async () => {
    const user = userEvent.setup();
    const loginMock = vi.fn().mockResolvedValue({
      _id: '1',
      name: 'Imam',
      role: ROLES.IMAM,
    });

    renderWithProviders(null, {
      route: '/login',
      authOverrides: { login: loginMock },
      routes: (
        <>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard/imam" element={<div>Imam Dashboard Target</div>} />
        </>
      ),
    });

    await user.type(screen.getByLabelText(/email address/i), 'imam@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'Password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Imam Dashboard Target')).toBeInTheDocument();
    });
  });

  it('shows expired-session banner when navigated with reason=expired', () => {
    renderWithProviders(null, {
      route: { pathname: '/login', state: { reason: 'expired' } },
      routes: <Route path="/login" element={<Login />} />,
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      /your session expired\. please log in again\./i
    );
  });
});
