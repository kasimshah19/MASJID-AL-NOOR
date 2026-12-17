import { screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import * as announcementsApi from '../../../api/announcements.api.js';
import AnnouncementDetail from '../AnnouncementDetail.jsx';

vi.mock('../../../api/announcements.api.js', () => ({
  getById: vi.fn(),
}));

describe('AnnouncementDetail plain-text safety', () => {
  it('renders XSS payload literally as plain text without executing or creating script elements', async () => {
    const xssPayload = 'Notice text <script>alert(1)</script> end of notice.';
    announcementsApi.getById.mockResolvedValueOnce({
      _id: '507f1f77bcf86cd799439011',
      title: 'Security Notice',
      content: xssPayload,
      category: 'NOTICE',
      isPinned: false,
      author: { _id: 'u1', name: 'Admin' },
      createdAt: '2026-12-17T10:00:00.000Z',
    });

    const { container } = renderWithProviders(null, {
      route: '/announcements/507f1f77bcf86cd799439011',
      routes: (
        <Route path="/announcements/:id" element={<AnnouncementDetail />} />
      ),
    });

    expect(await screen.findByText(xssPayload)).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
  });
});
