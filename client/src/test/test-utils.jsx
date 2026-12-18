import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import AuthContext from '../context/authContext.js';
import { PERMISSIONS, ROLES, extractUserRoles } from '../config/permissions.js';

const MEMBER_PERMS = [
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.PROFILE_UPDATE_OWN,
  PERMISSIONS.PRAYERS_READ,
];

const DEFAULT_ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: Object.values(PERMISSIONS),
  [ROLES.IMAM]: [
    ...MEMBER_PERMS,
    PERMISSIONS.PRAYERS_UPDATE,
    PERMISSIONS.PRAYERS_CONFIGURE,
    PERMISSIONS.PRAYERS_VERIFY,
    PERMISSIONS.CALENDAR_CONFIRM_DATES,
    PERMISSIONS.SPECIAL_TIMINGS_MANAGE,
    PERMISSIONS.ANNOUNCEMENTS_CREATE,
    PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN,
  ],
  [ROLES.COMMITTEE]: [
    ...MEMBER_PERMS,
    PERMISSIONS.ANNOUNCEMENTS_CREATE,
    PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN,
  ],
  [ROLES.AUDITOR]: [...MEMBER_PERMS, PERMISSIONS.AUDIT_LOGS_READ],
  [ROLES.TREASURER]: MEMBER_PERMS,
  [ROLES.TEACHER]: MEMBER_PERMS,
  [ROLES.VOLUNTEER]: MEMBER_PERMS,
  [ROLES.PARENT]: MEMBER_PERMS,
  [ROLES.MEMBER]: MEMBER_PERMS,
};

const computeUnionForUser = (user) => {
  const roles = extractUserRoles(user);
  const set = new Set();
  for (const r of roles) {
    for (const perm of DEFAULT_ROLE_PERMISSIONS[r] || []) {
      set.add(perm);
    }
  }
  return [...set];
};

export const createMockAuthValue = ({
  user = null,
  permissions = null,
  loading = false,
  authOverrides = {},
} = {}) => {
  const effectivePermissions = permissions ?? (user ? computeUnionForUser(user) : []);
  const userRoles = extractUserRoles(user);

  return {
    user,
    permissions: effectivePermissions,
    isAuthenticated: Boolean(user),
    mustChangePassword: Boolean(user?.mustChangePassword),
    loading,
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    updateUserLocally: vi.fn(),
    hasPermission: (perm) => effectivePermissions.includes(perm),
    hasAnyPermission: (...perms) =>
      perms.flat().some((p) => Boolean(p && effectivePermissions.includes(p))),
    hasAllPermissions: (...perms) => {
      const flat = perms.flat().filter(Boolean);
      return flat.length > 0 && flat.every((p) => effectivePermissions.includes(p));
    },
    hasRole: (...roles) => roles.flat().some((r) => userRoles.includes(r)),
    ...authOverrides,
  };
};

/**
 * Render UI inside MemoryRouter and a mocked AuthContext.Provider without requiring the backend.
 */
export const renderWithProviders = (
  ui,
  {
    user = null,
    permissions = null,
    loading = false,
    route = '/',
    routes = null,
    authOverrides = {},
  } = {}
) => {
  const authValue = createMockAuthValue({
    user,
    permissions,
    loading,
    authOverrides,
  });

  const tree = routes ? (
    <Routes>{routes}</Routes>
  ) : (
    <Routes>
      <Route path="*" element={ui} />
    </Routes>
  );

  return {
    authValue,
    ...render(
      <MemoryRouter initialEntries={[route]}>
        <AuthContext.Provider value={authValue}>{tree}</AuthContext.Provider>
      </MemoryRouter>
    ),
  };
};
