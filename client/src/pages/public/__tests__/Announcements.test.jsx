import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/test-utils.jsx';
import * as announcementsApi from '../../../api/announcements.api.js';
import Announcements from '../Announcements.jsx';

vi.mock('../../../api/announcements.api.js', () => ({
  list: vi.fn(),
}));

const SearchLocationDisplay = () => {
  const { search } = useLocation();
  return <div data-testid="location-search">{search}</div>;
};

describe('Public Announcements page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('syncs category filters to URL query string and clears filters from EmptyState', async () => {
    announcementsApi.list.mockResolvedValue({
      data: [],
      pagination: { page: 1, totalPages: 1, total: 0 },
    });

    renderWithProviders(null, {
      route: '/announcements?category=PROGRAM&search=tafsir',
      routes: (
        <Route
          path="/announcements"
          element={
            <>
              <Announcements />
              <SearchLocationDisplay />
            </>
          }
        />
      ),
    });

    expect(await screen.findByText('No announcements found')).toBeInTheDocument();
    expect(screen.getByTestId('location-search')).toHaveTextContent(
      '?category=PROGRAM&search=tafsir'
    );

    const clearButtons = screen.getAllByRole('button', { name: /clear filters/i });
    fireEvent.click(clearButtons[0]);

    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toBe('');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Notice' }));

    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent(
        '?category=NOTICE&page=1'
      );
    });
  });
});
