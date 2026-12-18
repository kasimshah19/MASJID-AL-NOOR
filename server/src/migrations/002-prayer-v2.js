import { SYSTEM_ROLE_CATALOG } from '../config/rbac.catalog.js';
import PrayerSettings, { buildDefaultPrayerSettingsPayload } from '../models/PrayerSettings.js';
import PrayerTime from '../models/PrayerTime.js';
import Role from '../models/Role.js';
import { syncRbac } from '../services/rbac.service.js';

export const name = '002-prayer-v2';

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
 * Apply (or dry-run) 002-prayer-v2 migration:
 * 1. Sync RBAC system roles with Phase 11 permissions (ADMIN & IMAM).
 * 2. Create singleton PrayerSettings (MANUAL mode, 21.32 N / 74.57 E, jamaat rules mirrored from PrayerTime) if missing.
 */
export const up = async ({ dryRun = false } = {}) => {
  const roleSummary = dryRun ? await previewRbacSync() : await syncRbac();

  const existing = await PrayerSettings.findOne({ singletonKey: 'DEFAULT' }).lean();
  let settingsCreated = 0;
  let settingsSkipped = 0;

  if (existing) {
    settingsSkipped = 1;
  } else {
    settingsCreated = 1;
    if (!dryRun) {
      const existingPrayers = await PrayerTime.find().lean();
      await PrayerSettings.create(buildDefaultPrayerSettingsPayload(existingPrayers));
    }
  }

  return {
    migration: name,
    dryRun,
    roles: roleSummary,
    prayerSettings: {
      created: settingsCreated,
      skipped: settingsSkipped,
    },
  };
};
