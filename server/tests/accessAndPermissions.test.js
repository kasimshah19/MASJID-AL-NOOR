import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, ROLE_VALUES } from '../src/config/constants.js';
import {
  LEGACY_PERMISSION_MAP,
  PERMISSION_FORMAT_REGEX,
  PERMISSION_VALUES,
  PERMISSIONS,
  isValidPermission,
} from '../src/config/permissions.js';
import {
  SYSTEM_ROLE_CATALOG,
  SYSTEM_ROLE_MAP,
} from '../src/config/rbac.catalog.js';
import {
  canAccess,
  getPermissionsForRoles,
  getPrimaryRole,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  hasRole,
} from '../src/lib/access.js';

describe('RBAC v2 permission catalog & role definitions', () => {
  it('enforces unique dot-notation permission values and valid helper lookups', () => {
    const uniqueValues = new Set(PERMISSION_VALUES);
    assert.equal(uniqueValues.size, Object.keys(PERMISSIONS).length);
    for (const value of PERMISSION_VALUES) {
      assert.match(value, PERMISSION_FORMAT_REGEX);
      assert.equal(isValidPermission(value), true);
    }
    assert.equal(isValidPermission('not.real'), false);
    assert.equal(isValidPermission(null), false);
  });

  it('maintains a complete Phase 9 -> Phase 10 legacy permission map', () => {
    const expectedOldKeys = [
      'DASHBOARD_VIEW',
      'PROFILE_EDIT_OWN',
      'PRAYER_VIEW',
      'PRAYER_UPDATE',
      'ANNOUNCEMENT_CREATE',
      'ANNOUNCEMENT_EDIT_OWN',
      'ANNOUNCEMENT_EDIT_ANY',
      'ANNOUNCEMENT_DELETE_ANY',
      'USERS_VIEW',
      'USERS_MANAGE',
      'ROLES_ASSIGN',
      'SETTINGS_MANAGE',
    ];
    for (const key of expectedOldKeys) {
      const mapped = LEGACY_PERMISSION_MAP[key];
      assert.ok(Array.isArray(mapped) && mapped.length >= 1, `Missing mapping for ${key}`);
      for (const perm of mapped) {
        assert.equal(isValidPermission(perm), true, `Invalid mapped permission ${perm}`);
      }
    }
  });

  it('registers all 9 system roles in ascending priority order', () => {
    const catalogKeys = SYSTEM_ROLE_CATALOG.map((r) => r.key);
    assert.deepEqual([...catalogKeys].sort(), [...ROLE_VALUES].sort());
    assert.equal(SYSTEM_ROLE_CATALOG[0].key, ROLES.ADMIN);
    assert.equal(SYSTEM_ROLE_CATALOG[SYSTEM_ROLE_CATALOG.length - 1].key, ROLES.MEMBER);
  });
});

describe('RBAC v2 multi-role resolver & policies', () => {
  it('computes the permission union across roles, ignores unknown roles, and denies empty arrays', () => {
    assert.deepEqual(getPermissionsForRoles([], SYSTEM_ROLE_MAP), []);
    assert.deepEqual(getPermissionsForRoles(['UNKNOWN_ROLE'], SYSTEM_ROLE_MAP), []);

    const union = getPermissionsForRoles(
      [ROLES.IMAM, ROLES.AUDITOR, 'UNKNOWN_ROLE'],
      SYSTEM_ROLE_MAP
    );
    assert.equal(union.includes(PERMISSIONS.PRAYERS_UPDATE), true);
    assert.equal(union.includes(PERMISSIONS.AUDIT_LOGS_READ), true);
    assert.equal(union.includes(PERMISSIONS.USERS_READ), false);
    assert.equal(union.indexOf(PERMISSIONS.DASHBOARD_VIEW), union.lastIndexOf(PERMISSIONS.DASHBOARD_VIEW));
  });

  it('resolves primary role using lowest priority number', () => {
    assert.equal(
      getPrimaryRole([ROLES.MEMBER, ROLES.AUDITOR, ROLES.IMAM], SYSTEM_ROLE_MAP),
      ROLES.IMAM
    );
    assert.equal(
      getPrimaryRole([ROLES.MEMBER, ROLES.TREASURER, ROLES.ADMIN], SYSTEM_ROLE_MAP),
      ROLES.ADMIN
    );
    assert.equal(getPrimaryRole([], SYSTEM_ROLE_MAP), ROLES.MEMBER);
  });

  it('evaluates hasRole, hasPermission, hasAnyPermission, and hasAllPermissions accurately', () => {
    const multiUser = {
      _id: 'u1',
      roles: [ROLES.IMAM, ROLES.AUDITOR],
      permissions: getPermissionsForRoles([ROLES.IMAM, ROLES.AUDITOR], SYSTEM_ROLE_MAP),
    };

    assert.equal(hasRole(multiUser, ROLES.ADMIN, ROLES.AUDITOR), true);
    assert.equal(hasRole(multiUser, ROLES.ADMIN, ROLES.TREASURER), false);
    assert.equal(hasPermission(multiUser, PERMISSIONS.AUDIT_LOGS_READ), true);
    assert.equal(hasPermission(multiUser, PERMISSIONS.SETTINGS_MANAGE), false);
    assert.equal(
      hasAnyPermission(multiUser, [PERMISSIONS.SETTINGS_MANAGE, PERMISSIONS.PRAYERS_UPDATE]),
      true
    );
    assert.equal(
      hasAllPermissions(multiUser, [PERMISSIONS.PRAYERS_UPDATE, PERMISSIONS.AUDIT_LOGS_READ]),
      true
    );
    assert.equal(
      hasAllPermissions(multiUser, [PERMISSIONS.PRAYERS_UPDATE, PERMISSIONS.SETTINGS_MANAGE]),
      false
    );
  });

  it('enforces canAccess ownership rules for announcements and example student guardian policy', () => {
    const admin = { _id: 'a1', permissions: [PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY] };
    const imam = {
      _id: 'i1',
      permissions: [PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN],
    };
    const imamOther = {
      _id: 'i2',
      permissions: [PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN],
    };
    const announcement = { _id: 'ann1', author: 'i1' };

    assert.equal(
      canAccess(
        admin,
        { any: PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY, own: PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN },
        announcement,
        'announcement'
      ),
      true
    );
    assert.equal(
      canAccess(
        imam,
        { any: PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY, own: PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN },
        announcement,
        'announcement'
      ),
      true
    );
    assert.equal(
      canAccess(
        imamOther,
        { any: PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY, own: PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN },
        announcement,
        'announcement'
      ),
      false
    );
    assert.equal(
      canAccess(
        admin,
        { any: PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY, own: PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN },
        null,
        'announcement'
      ),
      false
    );

    // Phase 21 Parent portal pattern with synthetic objects
    const parentA = { _id: 'p1', permissions: ['students.read_own'] };
    const parentB = { _id: 'p2', permissions: ['students.read_own'] };
    const teacher = { _id: 't1', permissions: ['students.read_any'] };
    const fakeStudent = { _id: 's1', guardianIds: ['p1'] };

    assert.equal(
      canAccess(
        parentA,
        { any: 'students.read_any', own: 'students.read_own' },
        fakeStudent,
        'student'
      ),
      true
    );
    assert.equal(
      canAccess(
        parentB,
        { any: 'students.read_any', own: 'students.read_own' },
        fakeStudent,
        'student'
      ),
      false
    );
    assert.equal(
      canAccess(
        teacher,
        { any: 'students.read_any', own: 'students.read_own' },
        fakeStudent,
        'student'
      ),
      true
    );
  });
});
