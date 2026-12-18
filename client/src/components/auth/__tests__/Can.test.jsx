import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PERMISSIONS, ROLES } from '../../../config/permissions.js';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import Can from '../Can.jsx';

describe('<Can>', () => {
  it('renders children when user has the required permission', () => {
    renderWithProviders(
      <Can permission={PERMISSIONS.USERS_READ}>
        <span>Manage Users</span>
      </Can>,
      { user: { _id: '1', name: 'Admin', roles: [ROLES.ADMIN, ROLES.MEMBER] } }
    );

    expect(screen.getByText('Manage Users')).toBeInTheDocument();
  });

  it('hides children and renders fallback when user lacks permission', () => {
    renderWithProviders(
      <Can permission={PERMISSIONS.USERS_READ} fallback={<span>No Access</span>}>
        <span>Manage Users</span>
      </Can>,
      { user: { _id: '2', name: 'Member', roles: [ROLES.MEMBER] } }
    );

    expect(screen.queryByText('Manage Users')).not.toBeInTheDocument();
    expect(screen.getByText('No Access')).toBeInTheDocument();
  });

  it('supports anyPermissions and multi-role hasRole evaluation', () => {
    renderWithProviders(
      <Can
        anyPermissions={[
          PERMISSIONS.SETTINGS_MANAGE,
          PERMISSIONS.AUDIT_LOGS_READ,
        ]}
        roles={[ROLES.AUDITOR, ROLES.ADMIN]}
      >
        <span>Audit Access</span>
      </Can>,
      {
        user: {
          _id: '3',
          name: 'Imam Auditor',
          roles: [ROLES.IMAM, ROLES.AUDITOR, ROLES.MEMBER],
        },
      }
    );

    expect(screen.getByText('Audit Access')).toBeInTheDocument();
  });
});
