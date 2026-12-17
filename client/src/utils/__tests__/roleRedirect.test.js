import { describe, expect, it } from 'vitest';
import { ROLES } from '../../config/permissions.js';
import { getDashboardPath } from '../roleRedirect.js';

describe('getDashboardPath', () => {
  it('maps ADMIN, IMAM, and MEMBER to their dashboard routes', () => {
    expect(getDashboardPath(ROLES.ADMIN)).toBe('/dashboard/admin');
    expect(getDashboardPath(ROLES.IMAM)).toBe('/dashboard/imam');
    expect(getDashboardPath(ROLES.MEMBER)).toBe('/dashboard/member');
  });

  it('falls back safely to /dashboard/member for unknown or missing roles', () => {
    expect(getDashboardPath('SUPERUSER')).toBe('/dashboard/member');
    expect(getDashboardPath(undefined)).toBe('/dashboard/member');
    expect(getDashboardPath(null)).toBe('/dashboard/member');
    expect(getDashboardPath('')).toBe('/dashboard/member');
  });
});
