import env from '../config/env.js';
import connectDB, { closeDB } from '../config/db.js';
import Migration from './Migration.js';
import * as migration001 from './001-rbac-v2.js';
import * as migration002 from './002-prayer-v2.js';

export const MIGRATIONS = [migration001, migration002];

export const getMigrationStatus = async () => {
  const applied = await Migration.find({}).sort({ appliedAt: 1 }).lean();
  const appliedMap = new Map(applied.map((m) => [m.name, m.appliedAt]));

  return MIGRATIONS.map((m) => ({
    name: m.name,
    applied: appliedMap.has(m.name),
    appliedAt: appliedMap.get(m.name) || null,
  }));
};

export const runPendingMigrations = async ({ dryRun = false } = {}) => {
  if (env.isProd && !dryRun && !env.confirmMigrate) {
    throw new Error(
      'Production migrations require CONFIRM_MIGRATE=yes. Take a mongodump backup first before migrating.'
    );
  }

  const appliedDocs = await Migration.find({}).select('name').lean();
  const appliedSet = new Set(appliedDocs.map((d) => d.name));
  const results = [];

  for (const migration of MIGRATIONS) {
    if (appliedSet.has(migration.name)) {
      results.push({
        migration: migration.name,
        skipped: true,
        reason: 'already applied',
      });
      continue;
    }

    const summary = await migration.up({ dryRun });
    if (!dryRun) {
      await Migration.create({ name: migration.name, appliedAt: new Date() });
    }
    results.push({ ...summary, skipped: false });
  }

  return results;
};

const runCli = async () => {
  const args = process.argv.slice(2);
  const command = args.find((arg) => !arg.startsWith('-')) || 'up';
  const dryRun = args.includes('--dry-run');

  console.info(
    'REMINDER: Always take a fresh `mongodump` backup before running migrations against real data.'
  );

  await connectDB();

  try {
    if (command === 'status') {
      const rows = await getMigrationStatus();
      console.info('\n=== Migration Status ===');
      for (const row of rows) {
        console.info(
          `- ${row.name}: ${row.applied ? `APPLIED (${row.appliedAt.toISOString()})` : 'PENDING'}`
        );
      }
      console.info('========================\n');
      return;
    }

    if (command === 'up') {
      const results = await runPendingMigrations({ dryRun });
      console.info(
        dryRun
          ? '\n=== Migration Dry-Run Summary (no writes performed) ==='
          : '\n=== Migration Apply Summary ==='
      );
      for (const item of results) {
        if (item.skipped) {
          console.info(`- ${item.migration}: skipped (${item.reason})`);
        } else if (item.users) {
          console.info(
            `- ${item.migration}: roles(${item.roles.created} created, ${item.roles.updated} updated, ${item.roles.unchanged} unchanged), users(${item.users.scanned} scanned, ${item.users.updated} updated, ${item.users.skipped} skipped)`
          );
        } else if (item.prayerSettings) {
          console.info(
            `- ${item.migration}: roles(${item.roles.created} created, ${item.roles.updated} updated, ${item.roles.unchanged} unchanged), prayerSettings(${item.prayerSettings.created} created, ${item.prayerSettings.skipped} skipped)`
          );
        } else {
          console.info(`- ${item.migration}: applied`);
        }
      }
      console.info('======================================================\n');
      return;
    }

    throw new Error(`Unknown migration command "${command}". Use "up" or "status".`);
  } finally {
    await closeDB();
  }
};

const isDirectExecution =
  process.argv[1] && process.argv[1].endsWith('runner.js');

if (isDirectExecution) {
  runCli().catch((err) => {
    console.error(`Migration failed: ${err.message}`);
    process.exit(1);
  });
}
