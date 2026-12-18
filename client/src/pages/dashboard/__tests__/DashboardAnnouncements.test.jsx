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
  listTrash: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  restore: vi.fn(),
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

const TRASH_ITEMS = [
  {
    _id: 'ann-deleted-1',
    title: 'Deleted Notice Item',
    category: 'NOTICE',
    author: { _id: 'imam-1', name: 'Imam One' },
    deletedBy: { _id: 'admin-1', name: 'Masjid Admin' },
    deletedAt: '2026-12-17T11:00:00.000Z',
  },
];

describe('DashboardAnnouncements action visibility, soft delete, and trash restore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    announcementsApi.list.mockResolvedValue({
      data: SAMPLE_ITEMS,
      pagination: { page: 1, totalPages: 1, total: 2 },
    });
    announcementsApi.listTrash.mockResolvedValue({
      data: TRASH_ITEMS,
      pagination: { page: 1, totalPages: 1, total: 1 },
    });
  });

  it('shows Edit+Delete on every row for ADMIN, uses soft-delete wording, and supports Deleted tab restore', async () => {
    announcementsApi.remove.mockResolvedValueOnce({ success: true });
    announcementsApi.restore.mockResolvedValueOnce({
      _id: 'ann-deleted-1',
      title: 'Deleted Notice Item',
    });

    renderWithProviders(<DashboardAnnouncements />, {
      user: { _id: 'admin-1', name: 'Masjid Admin', roles: [ROLES.ADMIN, ROLES.MEMBER] },
    });

    expect((await screen.findAllByText('Imam Own Notice')).length).toBeGreaterThan(0);

    const deleteImamButtons = screen.getAllByRole('button', {
      name: 'Delete Imam Own Notice',
    });
    fireEvent.click(deleteImamButtons[0]);
    expect(
      await screen.findByText(
        'Move this announcement to Deleted? You can restore it later.'
      )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(announcementsApi.remove).not.toHaveBeenCalled();

    fireEvent.click(deleteImamButtons[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Move to Deleted' }));

    await waitFor(() => {
      expect(announcementsApi.remove).toHaveBeenCalledWith('ann-imam');
    });
    expect(await screen.findByText('Announcement moved to Deleted.')).toBeInTheDocument();

    // Deleted tab visible for ADMIN and restores item after confirmation
    const deletedTab = screen.getByRole('tab', { name: 'Deleted' });
    fireEvent.click(deletedTab);

    expect((await screen.findAllByText('Deleted Notice Item')).length).toBeGreaterThan(0);
    const restoreBtn = screen.getAllByRole('button', {
      name: 'Restore Deleted Notice Item',
    })[0];
    fireEvent.click(restoreBtn);
    expect(await screen.findByText('Restore announcement')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Restore$/i }));

    await waitFor(() => {
      expect(announcementsApi.restore).toHaveBeenCalledWith('ann-deleted-1');
    });
    expect(await screen.findByText('Announcement restored.')).toBeInTheDocument();
  });

  it('shows Edit only on own rows and hides Delete and Deleted tab for IMAM', async () => {
    renderWithProviders(<DashboardAnnouncements />, {
      user: { _id: 'imam-1', name: 'Imam One', roles: [ROLES.IMAM, ROLES.MEMBER] },
    });

    expect((await screen.findAllByText('Imam Own Notice')).length).toBeGreaterThan(0);

    expect(
      screen.getAllByRole('link', { name: 'Edit Imam Own Notice' }).length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('link', { name: 'Edit Admin Official Notice' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Deleted' })).not.toBeInTheDocument();
  });

  it('blocks MEMBER via RoleRoute with Forbidden page', () => {
    renderWithProviders(null, {
      user: { _id: 'mem-1', name: 'Member', roles: [ROLES.MEMBER] },
      route: '/dashboard/announcements',
      routes: (
        <Route
          element={
            <RoleRoute allowedPermissions={[PERMISSIONS.ANNOUNCEMENTS_CREATE]} />
          }
        >
          <Route path="/dashboard/announcements" element={<DashboardAnnouncements />} />
        </Route>
      ),
    });

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
  });
});
