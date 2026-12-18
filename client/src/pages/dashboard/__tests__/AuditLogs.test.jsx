import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLES } from '../../../config/permissions.js';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import RoleRoute from '../../../routes/RoleRoute.jsx';
import * as auditApi from '../../../api/auditLogs.api.js';
import * as usersApi from '../../../api/users.api.js';
import AuditLogs from '../AuditLogs.jsx';

vi.mock('../../../api/auditLogs.api.js', () => ({
  getAuditLogs: vi.fn(),
  getAuditLogActions: vi.fn(),
}));

vi.mock('../../../api/users.api.js', () => ({
  getUsers: vi.fn(),
}));

const LocationProbe = () => {
  const { search } = useLocation();
  return <div data-testid="audit-search">{search}</div>;
};

describe('AuditLogs page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auditApi.getAuditLogActions.mockResolvedValue([
      'auth.login',
      'access.denied',
    ]);
    usersApi.getUsers.mockResolvedValue({ data: [] });
    auditApi.getAuditLogs.mockResolvedValue({
      data: [
        {
          _id: 'log-1',
          createdAt: '2026-12-18T08:00:00.000Z',
          actorName: 'Member User',
          actorRoles: [ROLES.MEMBER],
          action: 'access.denied',
          entityType: 'Route',
          entityId: null,
          outcome: 'denied',
          ip: '127.0.0.1',
          requestId: 'req-uuid-123',
          userAgent: 'VitestBrowser/1.0',
          metadata: { route: 'GET /api/users' },
        },
      ],
      pagination: { page: 1, pages: 1, total: 1 },
    });
  });

  it('allows AUDITOR, syncs filters to URL, shows denied badge, and opens read-only detail modal', async () => {
    renderWithProviders(
      <>
        <LocationProbe />
        <AuditLogs />
      </>,
      {
        user: { _id: 'aud-1', name: 'Auditor', roles: [ROLES.AUDITOR, ROLES.MEMBER] },
        route: '/dashboard/audit-logs',
      }
    );

    expect((await screen.findAllByText('Member User')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('denied').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Outcome'), {
      target: { value: 'denied' },
    });
    await waitFor(() => {
      expect(screen.getByTestId('audit-search').textContent).toContain(
        'outcome=denied'
      );
    });

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Inspect audit entry log-1' })[0]
    );
    expect(await screen.findByText('Audit Event Details')).toBeInTheDocument();
    expect(screen.getByText('req-uuid-123')).toBeInTheDocument();
    expect(screen.getByText('GET /api/users')).toBeInTheDocument();
  });

  it('renders EmptyState cleanly when no audit logs match', async () => {
    auditApi.getAuditLogs.mockResolvedValueOnce({
      data: [],
      pagination: { page: 1, pages: 1, total: 0 },
    });

    renderWithProviders(<AuditLogs />, {
      user: { _id: 'aud-1', name: 'Auditor', roles: [ROLES.AUDITOR, ROLES.MEMBER] },
    });

    expect(await screen.findByText('No audit events match')).toBeInTheDocument();
  });

  it('renders Forbidden for IMAM and MEMBER lacking audit_logs.read', () => {
    for (const role of [ROLES.IMAM, ROLES.MEMBER]) {
      const { unmount } = renderWithProviders(null, {
        user: { _id: 'u1', name: 'Blocked', roles: [role, ROLES.MEMBER] },
        route: '/dashboard/audit-logs',
        routes: (
          <Route
            element={
              <RoleRoute allowedPermissions={[PERMISSIONS.AUDIT_LOGS_READ]} />
            }
          >
            <Route path="/dashboard/audit-logs" element={<AuditLogs />} />
          </Route>
        ),
      });
      expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
      unmount();
    }
  });
});
