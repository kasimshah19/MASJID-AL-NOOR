import { screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../../config/permissions.js';
import { renderWithProviders } from '../../test/test-utils.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';

describe('Dashboard sidebar navigation filtering', () => {
  it('shows Overview and Profile for MEMBER', () => {
    renderWithProviders(null, {
      user: { _id: '1', name: 'Member User', role: ROLES.MEMBER },
      route: '/dashboard/member',
      routes: (
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route path="member" element={<div>Overview Content</div>} />
        </Route>
      ),
    });

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Prayer Times' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Announcements' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Masjid Settings' })).not.toBeInTheDocument();
  });

  it('shows Overview, Prayer Times, Announcements, and Profile for IMAM', () => {
    renderWithProviders(null, {
      user: { _id: '2', name: 'Imam User', role: ROLES.IMAM },
      route: '/dashboard/imam',
      routes: (
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route path="imam" element={<div>Imam Overview</div>} />
        </Route>
      ),
    });

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Prayer Times' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Announcements' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Masjid Settings' })).not.toBeInTheDocument();
  });

  it('shows all sidebar items for ADMIN', () => {
    renderWithProviders(null, {
      user: { _id: '3', name: 'Admin User', role: ROLES.ADMIN },
      route: '/dashboard/admin',
      routes: (
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route path="admin" element={<div>Admin Overview</div>} />
        </Route>
      ),
    });

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Prayer Times' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Announcements' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Users' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Masjid Settings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
  });
});
