import env from '../config/env.js';
import { ROLE_VALUES } from '../config/constants.js';
import { getPermissionsGroupedByResource } from '../config/permissions.js';
import { SYSTEM_ROLE_CATALOG, SYSTEM_ROLE_MAP } from '../config/rbac.catalog.js';
import Role from '../models/Role.js';
import User from '../models/User.js';
import {
  getPermissionsForRoles,
  getPrimaryRole,
  normalizeRoleKeys,
} from '../lib/access.js';

const ROLE_CACHE_TTL_MS = 60_000;

let cachedRoleMap = new Map(SYSTEM_ROLE_MAP);
let lastLoadedAt = 0;
let refreshIntervalId = null;

const samePermissions = (a = [], b = []) => {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((val, idx) => val === sortedB[idx]);
};

/**
 * Load all roles from MongoDB into the in-memory RBAC lookup map.
 * Note: Role definitions change only on `rbac:sync` or deployment, so a 60s TTL cache avoids per-request DB reads.
 */
export const loadRoleCache = async () => {
  const docs = await Role.find({}).sort({ priority: 1, key: 1 }).lean();
  const nextMap = new Map();

  for (const doc of docs) {
    nextMap.set(doc.key, {
      key: doc.key,
      name: doc.name,
      description: doc.description,
      priority: doc.priority,
      isSystem: Boolean(doc.isSystem),
      permissions: new Set(doc.permissions || []),
    });
  }

  cachedRoleMap = nextMap;
  lastLoadedAt = Date.now();
  return cachedRoleMap;
};

/**
 * Return cached role map synchronously (falls back to catalog prior to first DB load).
 */
export const getCachedRoleMap = () => cachedRoleMap;

/**
 * Ensure the in-memory role cache is populated and within the 60s freshness window.
 */
export const ensureRoleCache = async () => {
  if (lastLoadedAt === 0 || Date.now() - lastLoadedAt >= ROLE_CACHE_TTL_MS) {
    await loadRoleCache();
  }
  return cachedRoleMap;
};

/**
 * Start background 60-second cache refresh timer (unreffed so scripts/tests exit cleanly).
 */
export const startRoleCacheRefreshTimer = () => {
  if (refreshIntervalId) return;
  refreshIntervalId = setInterval(() => {
    loadRoleCache().catch((err) => {
      console.error('Failed to refresh RBAC role cache:', err.message);
    });
  }, ROLE_CACHE_TTL_MS);
  if (typeof refreshIntervalId.unref === 'function') {
    refreshIntervalId.unref();
  }
};

export const stopRoleCacheRefreshTimer = () => {
  if (refreshIntervalId) {
    clearInterval(refreshIntervalId);
    refreshIntervalId = null;
  }
};

/**
 * Idempotently upsert all system roles from `SYSTEM_ROLE_CATALOG` into MongoDB.
 * Code definitions win for system roles. Refreshes the in-memory cache afterwards.
 */
export const syncRbac = async () => {
  let created = 0;
  let updated = 0;
  let unchanged = 0;

  for (const def of SYSTEM_ROLE_CATALOG) {
    const existing = await Role.findOne({ key: def.key });
    if (!existing) {
      await Role.create({
        key: def.key,
        name: def.name,
        description: def.description,
        priority: def.priority,
        isSystem: true,
        permissions: [...def.permissions],
      });
      created += 1;
      continue;
    }

    const needsUpdate =
      existing.name !== def.name ||
      existing.description !== def.description ||
      existing.priority !== def.priority ||
      !existing.isSystem ||
      !samePermissions(existing.permissions, def.permissions);

    if (needsUpdate) {
      existing.name = def.name;
      existing.description = def.description;
      existing.priority = def.priority;
      existing.isSystem = true;
      existing.permissions = [...def.permissions];
      await existing.save();
      updated += 1;
    } else {
      unchanged += 1;
    }
  }

  await loadRoleCache();
  return { created, updated, unchanged };
};

/**
 * Verify all system roles exist in MongoDB at server startup.
 * Development/test auto-syncs missing roles; production fails fast requiring `npm run migrate:up`.
 */
export const ensureRbacReady = async () => {
  const existingKeys = new Set(
    (await Role.find({ key: { $in: ROLE_VALUES } }).select('key').lean()).map(
      (r) => r.key
    )
  );
  const missingKeys = ROLE_VALUES.filter((key) => !existingKeys.has(key));

  if (missingKeys.length > 0) {
    if (env.isProd) {
      throw new Error(
        `Missing RBAC system roles (${missingKeys.join(', ')}). Run npm run migrate:up`
      );
    }
    await syncRbac();
  } else {
    await loadRoleCache();
  }

  startRoleCacheRefreshTimer();
  return cachedRoleMap;
};

/**
 * Resolve effective roles array, primary role, and union permissions for any User doc/object.
 */
export const resolveUserAccess = (user, roleMap = cachedRoleMap) => {
  const roles = normalizeRoleKeys(user);
  const effectiveRoles = roles.length > 0 ? roles : ['MEMBER'];
  const primaryRole = getPrimaryRole(effectiveRoles, roleMap) || 'MEMBER';
  const permissions = getPermissionsForRoles(effectiveRoles, roleMap);
  return {
    roles: effectiveRoles,
    role: primaryRole,
    permissions,
  };
};

/**
 * Validate whether all provided role keys exist in the Role collection.
 */
export const assertValidRoleKeysExist = async (roleKeys) => {
  const uniqueKeys = normalizeRoleKeys(roleKeys);
  const docs = await Role.find({ key: { $in: uniqueKeys } })
    .select('key priority')
    .lean();
  const foundKeys = new Set(docs.map((d) => d.key));
  const missing = uniqueKeys.filter((k) => !foundKeys.has(k));
  return {
    valid: missing.length === 0,
    missing,
  };
};

/**
 * Return all roles sorted by priority alongside active + total user counts per role.
 */
export const listRolesWithUserCounts = async () => {
  const [roles, counts] = await Promise.all([
    Role.find({}).sort({ priority: 1, key: 1 }).lean(),
    User.aggregate([
      {
        $project: {
          effectiveRoles: {
            $cond: [
              { $gt: [{ $size: { $ifNull: ['$roles', []] } }, 0] },
              '$roles',
              [{ $ifNull: ['$role', 'MEMBER'] }],
            ],
          },
          isActive: 1,
        },
      },
      { $unwind: '$effectiveRoles' },
      {
        $group: {
          _id: '$effectiveRoles',
          userCount: { $sum: 1 },
          activeUserCount: {
            $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const countMap = new Map(
    counts.map((c) => [
      c._id,
      { userCount: c.userCount, activeUserCount: c.activeUserCount },
    ])
  );

  return roles.map((role) => {
    const stat = countMap.get(role.key) || { userCount: 0, activeUserCount: 0 };
    return {
      key: role.key,
      name: role.name,
      description: role.description,
      priority: role.priority,
      isSystem: Boolean(role.isSystem),
      permissions: role.permissions || [],
      userCount: stat.userCount,
      activeUserCount: stat.activeUserCount,
    };
  });
};

export const getGroupedPermissionCatalog = () => ({
  grouped: getPermissionsGroupedByResource(),
});
