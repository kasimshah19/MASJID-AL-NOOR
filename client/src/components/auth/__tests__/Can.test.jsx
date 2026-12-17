import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PERMISSIONS, ROLES } from '../../../config/permissions.js';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import Can from '../Can.jsx';

describe('<Can>', () => {
  it('renders children when user has the required permission', () => {
    renderWithProviders(
      <Can permission={PERMISSIONS.USERS_VIEW}>
        <span>Manage Users</span>
      </Can>,
      { user: { _id: '1', name: 'Admin', role: ROLES.ADMIN } }
    );

    expect(screen.getByText('Manage Users')).toBeInTheDocument();
  });

  it('hides children and renders fallback when user lacks permission', () => {
    renderWithProviders(
      <Can permission={PERMISSIONS.USERS_VIEW} fallback={<span>No Access</span>}>
        <span>Manage Users</span>
      </Can>,
      { user: { _id: '2', name: 'Member', role: ROLES.MEMBER } }
    );

    expect(screen.queryByText('Manage Users')).not.toBeInTheDocument();
    expect(screen.getByText('No Access')).toBeInTheDocument();
  });
});
