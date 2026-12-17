import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSION_VALUES, ROLES } from '../../../config/permissions.js';
import AuthContext from '../../../context/authContext.js';
import { createMockAuthValue } from '../../../test/test-utils.jsx';
import * as announcementsApi from '../../../api/announcements.api.js';
import DashboardAnnouncementForm from '../DashboardAnnouncementForm.jsx';

vi.mock('../../../api/announcements.api.js', () => ({
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

const renderForm = (initialEntry = '/dashboard/announcements/new') => {
  const authValue = createMockAuthValue({
    user: { _id: 'imam-1', name: 'Imam User', role: ROLES.IMAM },
    permissions: PERMISSION_VALUES,
  });

  const router = createMemoryRouter(
    [
      { path: '/dashboard/announcements/new', element: <DashboardAnnouncementForm /> },
      { path: '/dashboard/announcements/:id/edit', element: <DashboardAnnouncementForm /> },
      { path: '/dashboard/announcements', element: <div>Announcements List Page</div> },
    ],
    { initialEntries: [initialEntry] }
  );

  return render(
    <AuthContext.Provider value={authValue}>
      <RouterProvider router={router} />
    </AuthContext.Provider>
  );
};

describe('DashboardAnnouncementForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows inline validation errors, character counters, and toggles Event Date only for PROGRAM', async () => {
    renderForm();

    expect(screen.getByText('0 / 120 characters (min 3)')).toBeInTheDocument();
    expect(screen.getByText('0 / 5000 characters (min 10)')).toBeInTheDocument();
    expect(screen.queryByLabelText(/event date/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Hi' } });
    fireEvent.change(screen.getByLabelText(/content/i), { target: { value: 'Too short' } });
    fireEvent.click(screen.getByRole('button', { name: /publish announcement/i }));

    expect(
      await screen.findByText('Title must be at least 3 characters')
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Content must be at least 10 characters')
    ).toBeInTheDocument();
    expect(announcementsApi.create).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/category/i), {
      target: { value: 'PROGRAM' },
    });
    expect(screen.getByLabelText(/event date/i)).toBeInTheDocument();
  });

  it('submits payload without author key and maps backend field errors', async () => {
    announcementsApi.create.mockRejectedValueOnce({
      message: 'Validation failed',
      errors: [{ field: 'title', message: 'Server rejected title' }],
    });

    renderForm();

    fireEvent.change(screen.getByLabelText(/title/i), {
      target: { value: 'Friday Youth Circle' },
    });
    fireEvent.change(screen.getByLabelText(/content/i), {
      target: { value: 'Join us after Maghrib for a community discussion.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /publish announcement/i }));

    expect(await screen.findByText('Server rejected title')).toBeInTheDocument();

    announcementsApi.create.mockResolvedValueOnce({ _id: 'ann-99' });
    fireEvent.click(screen.getByRole('button', { name: /publish announcement/i }));

    await waitFor(() => {
      expect(announcementsApi.create).toHaveBeenCalledTimes(2);
    });

    const submitted = announcementsApi.create.mock.calls[1][0];
    expect(submitted).toEqual({
      title: 'Friday Youth Circle',
      content: 'Join us after Maghrib for a community discussion.',
      category: 'NOTICE',
      isPinned: false,
      eventDate: null,
    });
    expect(submitted.author).toBeUndefined();
    expect(await screen.findByText('Announcements List Page')).toBeInTheDocument();
  });

  it('blocks navigation with ConfirmModal when the form has unsaved changes', async () => {
    renderForm();

    fireEvent.change(screen.getByLabelText(/title/i), {
      target: { value: 'Draft Title Here' },
    });

    fireEvent.click(screen.getByRole('link', { name: /back to list/i }));

    expect(await screen.findByText('Unsaved changes')).toBeInTheDocument();
    expect(
      screen.getByText(/leave without saving\?/i)
    ).toBeInTheDocument();
  });
});
