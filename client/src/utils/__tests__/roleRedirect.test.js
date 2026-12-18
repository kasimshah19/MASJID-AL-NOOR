import { describe, expect, it } from 'vitest';
import { ROLES } from '../../config/permissions.js';
import { getDashboardPath } from '../roleRedirect.js';

describe('getDashboardPath', () => {
  it('maps single roles and multi-role arrays by highest privilege priority', () => {
    expect(getDashboardPath(ROLES.ADMIN)).toBe('/dashboard/admin');
    expect(getDashboardPath(ROLES.IMAM)).toBe('/dashboard/imam');
    expect(getDashboardPath(ROLES.MEMBER)).toBe('/dashboard/member');

    expect(getDashboardPath([ROLES.MEMBER, ROLES.AUDITOR, ROLES.IMAM])).toBe(
      '/dashboard/imam'
    );
    expect(getDashboardPath([ROLES.IMAM, ROLES.ADMIN, ROLES.MEMBER])).toBe(
      '/dashboard/admin'
    );
    expect(getDashboardPath({ roles: [ROLES.TREASURER, ROLES.MEMBER] })).toBe(
      '/dashboard/member'
    );
    expect(getDashboardPath({ roles: [ROLES.TEACHER, ROLES.PARENT] })).toBe(
      '/dashboard/member'
    );
  });

  it('falls back safely to /dashboard/member for unknown or missing roles', () => {
    expect(getDashboardPath('SUPERUSER')).toBe('/dashboard/member');
    expect(getDashboardPath(undefined)).toBe('/dashboard/member');
    expect(getDashboardPath(null)).toBe('/dashboard/member');
    expect(getDashboardPath('')).toBe('/dashboard/member');
  });
});
