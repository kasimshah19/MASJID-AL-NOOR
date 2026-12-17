import { screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../../config/permissions.js';
import { renderWithProviders } from '../../test/test-utils.jsx';
import GuestRoute from '../GuestRoute.jsx';

describe('GuestRoute', () => {
  it('redirects authenticated users to their own dashboard', () => {
    renderWithProviders(null, {
      user: { _id: '1', name: 'Imam User', role: ROLES.IMAM },
      route: '/login',
      routes: (
        <>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<div>Login Form</div>} />
          </Route>
          <Route path="/dashboard/imam" element={<div>Imam Dashboard</div>} />
        </>
      ),
    });

    expect(screen.getByText('Imam Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Login Form')).not.toBeInTheDocument();
  });

  it('renders child route for guests', () => {
    renderWithProviders(null, {
      user: null,
      route: '/login',
      routes: (
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<div>Login Form</div>} />
        </Route>
      ),
    });

    expect(screen.getByText('Login Form')).toBeInTheDocument();
  });
});
