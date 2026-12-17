import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import AuthContext from '../context/authContext.js';
import { PERMISSIONS, ROLES } from '../config/permissions.js';

const DEFAULT_ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: Object.values(PERMISSIONS),
  [ROLES.IMAM]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PROFILE_EDIT_OWN,
    PERMISSIONS.PRAYER_VIEW,
    PERMISSIONS.PRAYER_UPDATE,
    PERMISSIONS.ANNOUNCEMENT_CREATE,
    PERMISSIONS.ANNOUNCEMENT_EDIT_OWN,
  ],
  [ROLES.MEMBER]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PROFILE_EDIT_OWN,
    PERMISSIONS.PRAYER_VIEW,
  ],
};

export const createMockAuthValue = ({
  user = null,
  permissions = null,
  loading = false,
  authOverrides = {},
} = {}) => {
  const effectivePermissions =
    permissions ?? (user?.role ? DEFAULT_ROLE_PERMISSIONS[user.role] || [] : []);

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
    hasRole: (...roles) => Boolean(user?.role && roles.includes(user.role)),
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
