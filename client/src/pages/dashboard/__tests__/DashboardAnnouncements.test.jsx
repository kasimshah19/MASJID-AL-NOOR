import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLES } from '../../../config/permissions.js';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import RoleRoute from '../../../routes/RoleRoute.jsx';
import * as announcementsApi from '../../../api/announcements.api.js';
import DashboardAnnouncements from '../DashboardAnnouncements.jsx';

vi.mock('../../../api/announcements.api.js', () => ({
  list: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}));

const SAMPLE_ITEMS = [
  {
    _id: 'ann-imam',
    title: 'Imam Own Notice',
    content: 'Posted by Imam user for testing.',
    category: 'NOTICE',
    isPinned: false,
    author: { _id: 'imam-1', name: 'Imam One' },
    createdAt: '2026-12-17T10:00:00.000Z',
  },
  {
    _id: 'ann-admin',
    title: 'Admin Official Notice',
    content: 'Posted by Admin user for testing.',
    category: 'UPDATE',
    isPinned: true,
    author: { _id: 'admin-1', name: 'Masjid Admin' },
    createdAt: '2026-12-17T09:00:00.000Z',
  },
];

describe('DashboardAnnouncements action visibility & delete flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    announcementsApi.list.mockResolvedValue({
      data: SAMPLE_ITEMS,
      pagination: { page: 1, totalPages: 1, total: 2 },
    });
  });

  it('shows Edit+Delete on every row for ADMIN and completes ConfirmModal delete flow', async () => {
    announcementsApi.remove.mockResolvedValueOnce({ success: true });

    renderWithProviders(<DashboardAnnouncements />, {
      user: { _id: 'admin-1', name: 'Masjid Admin', role: ROLES.ADMIN },
    });

    expect((await screen.findAllByText('Imam Own Notice')).length).toBeGreaterThan(0);

    expect(
      screen.getAllByRole('link', { name: 'Edit Imam Own Notice' }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('link', { name: 'Edit Admin Official Notice' }).length
    ).toBeGreaterThan(0);

    const deleteImamButtons = screen.getAllByRole('button', {
      name: 'Delete Imam Own Notice',
    });
    expect(deleteImamButtons.length).toBeGreaterThan(0);

    fireEvent.click(deleteImamButtons[0]);
    expect(await screen.findByText('Delete announcement')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(announcementsApi.remove).not.toHaveBeenCalled();

    fireEvent.click(deleteImamButtons[0]);
    const confirmDeleteBtn = await screen.findByRole('button', { name: 'Delete' });
    fireEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(announcementsApi.remove).toHaveBeenCalledWith('ann-imam');
    });
    expect(await screen.findByText('Announcement deleted.')).toBeInTheDocument();
  });

  it('shows Edit only on own rows and hides Delete for IMAM', async () => {
    renderWithProviders(<DashboardAnnouncements />, {
      user: { _id: 'imam-1', name: 'Imam One', role: ROLES.IMAM },
    });

    expect((await screen.findAllByText('Imam Own Notice')).length).toBeGreaterThan(0);

    expect(
      screen.getAllByRole('link', { name: 'Edit Imam Own Notice' }).length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('link', { name: 'Edit Admin Official Notice' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });

  it('blocks MEMBER via RoleRoute with Forbidden page', () => {
    renderWithProviders(null, {
      user: { _id: 'mem-1', name: 'Member', role: ROLES.MEMBER },
      route: '/dashboard/announcements',
      routes: (
        <Route
          element={<RoleRoute allowedPermissions={[PERMISSIONS.ANNOUNCEMENT_CREATE]} />}
        >
          <Route path="/dashboard/announcements" element={<DashboardAnnouncements />} />
        </Route>
      ),
    });

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
  });
});
