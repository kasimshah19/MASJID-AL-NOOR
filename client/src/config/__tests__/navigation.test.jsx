import { screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../../config/permissions.js';
import { renderWithProviders } from '../../test/test-utils.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';

const renderLayoutForUser = (user, route) =>
  renderWithProviders(null, {
    user,
    route,
    routes: (
      <Route path="/dashboard" element={<DashboardLayout />}>
        <Route path="admin" element={<div>Admin Overview</div>} />
        <Route path="imam" element={<div>Imam Overview</div>} />
        <Route path="member" element={<div>Member Overview</div>} />
      </Route>
    ),
  });

describe('Dashboard sidebar navigation filtering', () => {
  it('shows Overview and Profile for MEMBER and TREASURER', () => {
    for (const role of [ROLES.MEMBER, ROLES.TREASURER]) {
      const { unmount } = renderLayoutForUser(
        { _id: `u-${role}`, name: `${role} User`, roles: [role, ROLES.MEMBER] },
        '/dashboard/member'
      );

      expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Prayer Times' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Announcements' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Roles' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Audit Log' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Masjid Settings' })).not.toBeInTheDocument();
      unmount();
    }
  });

  it('shows Audit Log in addition to Overview and Profile for AUDITOR', () => {
    renderLayoutForUser(
      { _id: 'aud-1', name: 'Auditor User', roles: [ROLES.AUDITOR, ROLES.MEMBER] },
      '/dashboard/member'
    );

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Audit Log' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Roles' })).not.toBeInTheDocument();
  });

  it('shows Overview, Prayer Times, Announcements, and Profile for IMAM', () => {
    renderLayoutForUser(
      { _id: '2', name: 'Imam User', roles: [ROLES.IMAM, ROLES.MEMBER] },
      '/dashboard/imam'
    );

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Prayer Times' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Announcements' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Audit Log' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
  });

  it('shows union of sidebar items for multi-role IMAM + AUDITOR', () => {
    renderLayoutForUser(
      { _id: 'multi-1', name: 'Imam Auditor', roles: [ROLES.IMAM, ROLES.AUDITOR, ROLES.MEMBER] },
      '/dashboard/imam'
    );

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Prayer Times' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Announcements' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Audit Log' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Roles' })).not.toBeInTheDocument();
  });

  it('shows all sidebar items including Roles and Audit Log for ADMIN', () => {
    renderLayoutForUser(
      { _id: '3', name: 'Admin User', roles: [ROLES.ADMIN, ROLES.MEMBER] },
      '/dashboard/admin'
    );

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Prayer Times' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Announcements' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Users' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Roles' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Audit Log' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Masjid Settings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
  });
});
