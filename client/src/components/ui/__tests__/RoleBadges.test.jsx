import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../../../config/permissions.js';
import RoleBadges from '../RoleBadges.jsx';

describe('RoleBadges', () => {
  it('orders roles primary-first and caps visible badges with +N overflow tooltip', () => {
    render(
      <RoleBadges
        roles={[ROLES.MEMBER, ROLES.AUDITOR, ROLES.TREASURER, ROLES.ADMIN]}
        maxVisible={3}
      />
    );

    const adminBadge = screen.getByText('Admin');
    const treasurerBadge = screen.getByText('Treasurer');
    const auditorBadge = screen.getByText('Auditor');
    expect(adminBadge).toBeInTheDocument();
    expect(treasurerBadge).toBeInTheDocument();
    expect(auditorBadge).toBeInTheDocument();
    expect(screen.queryByText('Member')).not.toBeInTheDocument();
    expect(screen.getByText('+1')).toBeInTheDocument();
    expect(screen.getByTitle(/Also holds: Member/i)).toBeInTheDocument();
  });
});
