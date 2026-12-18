import mongoose from 'mongoose';
import { ROLES } from '../config/constants.js';
import { SYSTEM_ROLE_CATALOG, SYSTEM_ROLE_MAP } from '../config/rbac.catalog.js';
import { getPrimaryRole, normalizeRoleKeys } from '../lib/access.js';
import Role from '../models/Role.js';
import { syncRbac } from '../services/rbac.service.js';

const BATCH_SIZE = 500;

export const name = '001-rbac-v2';

const samePermissions = (a = [], b = []) => {
  if (a.length !== b.length) return false;
  const sA = [...a].sort();
  const sB = [...b].sort();
  return sA.every((v, idx) => v === sB[idx]);
};

const previewRbacSync = async () => {
  let created = 0;
  let updated = 0;
  let unchanged = 0;

  for (const def of SYSTEM_ROLE_CATALOG) {
    const existing = await Role.findOne({ key: def.key }).lean();
    if (!existing) {
      created += 1;
      continue;
    }
    const needsUpdate =
      existing.name !== def.name ||
      existing.description !== def.description ||
      existing.priority !== def.priority ||
      !existing.isSystem ||
      !samePermissions(existing.permissions, def.permissions);
    if (needsUpdate) updated += 1;
    else unchanged += 1;
  }

  return { created, updated, unchanged };
};

/**
 * Compute migrated `roles[]` and legacy `role` mirror without touching password or other fields.
 */
export const computeUserRbacBackfill = (doc) => {
  const hasExistingRoles = Array.isArray(doc?.roles) && doc.roles.length > 0;
  if (hasExistingRoles) {
    return null;
  }

  const rawRoles = [ROLES.MEMBER];
  if (doc?.role && typeof doc.role === 'string') {
    rawRoles.push(doc.role);
  }

  const normalized = normalizeRoleKeys(rawRoles).filter((key) =>
    SYSTEM_ROLE_MAP.has(key)
  );
  if (!normalized.includes(ROLES.MEMBER)) {
    normalized.push(ROLES.MEMBER);
  }

  normalized.sort((a, b) => {
    const pA = SYSTEM_ROLE_MAP.get(a)?.priority ?? Number.MAX_SAFE_INTEGER;
    const pB = SYSTEM_ROLE_MAP.get(b)?.priority ?? Number.MAX_SAFE_INTEGER;
    return pA !== pB ? pA - pB : a.localeCompare(b);
  });

  const primaryRole = getPrimaryRole(normalized, SYSTEM_ROLE_MAP) || ROLES.MEMBER;

  return {
    roles: normalized,
    role: primaryRole,
  };
};

/**
 * Apply (or dry-run) 001-rbac-v2 migration:
 * 1. Sync system Role definitions.
 * 2. Backfill `roles[]` + legacy `role` mirror on users missing `roles[]` in 500-doc bulkWrite batches.
 */
export const up = async ({ dryRun = false } = {}) => {
  const roleSummary = dryRun ? await previewRbacSync() : await syncRbac();

  const usersCollection = mongoose.connection.db.collection('users');
  const cursor = usersCollection.find(
    {},
    { projection: { _id: 1, role: 1, roles: 1 } }
  );

  let scanned = 0;
  let updated = 0;
  let skipped = 0;
  let ops = [];

  for await (const doc of cursor) {
    scanned += 1;
    const patch = computeUserRbacBackfill(doc);
    if (!patch) {
      skipped += 1;
      continue;
    }

    if (!dryRun) {
      ops.push({
        updateOne: {
          filter: { _id: doc._id },
          update: {
            $set: {
              roles: patch.roles,
              role: patch.role,
            },
          },
        },
      });

      if (ops.length >= BATCH_SIZE) {
        const res = await usersCollection.bulkWrite(ops, { ordered: false });
        updated += res.modifiedCount || ops.length;
        ops = [];
      }
    } else {
      updated += 1;
    }
  }

  if (!dryRun && ops.length > 0) {
    const res = await usersCollection.bulkWrite(ops, { ordered: false });
    updated += res.modifiedCount || ops.length;
  }

  return {
    migration: name,
    dryRun,
    roles: roleSummary,
    users: { scanned, updated, skipped },
  };
};
