import { screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ROLES } from '../../config/permissions.js';
import { renderWithProviders } from '../../test/test-utils.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';

describe('Dashboard SEO noindex guard', () => {
  afterEach(() => {
    document.head.querySelector('meta[name="robots"]')?.remove();
  });

  it('adds meta name="robots" content="noindex, nofollow" while mounted inside DashboardLayout', () => {
    const { unmount } = renderWithProviders(null, {
      user: { _id: '1', name: 'Member', role: ROLES.MEMBER },
      route: '/dashboard/member',
      routes: (
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route path="member" element={<div>Member Body</div>} />
        </Route>
      ),
    });

    expect(screen.getByText('Member Body')).toBeInTheDocument();
    const meta = document.head.querySelector('meta[name="robots"]');
    expect(meta).toHaveAttribute('content', 'noindex, nofollow');

    unmount();
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});
