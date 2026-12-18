import 'dotenv/config';
import mongoose from 'mongoose';
import assert from 'node:assert/strict';
import connectDB, { closeDB } from '../src/config/db.js';
import { ROLES } from '../src/config/constants.js';
import { up as run001 } from '../src/migrations/001-rbac-v2.js';

const main = async () => {
  console.log('\nRunning Phase 10 Migration (001-rbac-v2) verification test...\n');
  await connectDB();

  const usersCol = mongoose.connection.db.collection('users');
  const stamp = Date.now();
  const legacyId = new mongoose.Types.ObjectId();
  const migratedId = new mongoose.Types.ObjectId();
  const preservedHash = '$2b$12$testHashValueKeptIntact0000000000000000000000000000';

  try {
    // Insert a legacy-shaped user directly (only `role`, NO `roles` field)
    await usersCol.insertMany([
      {
        _id: legacyId,
        name: 'Legacy Imam Test',
        email: `mig.legacy.${stamp}@test.local`,
        password: preservedHash,
        role: ROLES.IMAM,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: migratedId,
        name: 'Already Migrated Auditor Test',
        email: `mig.done.${stamp}@test.local`,
        password: preservedHash,
        roles: [ROLES.AUDITOR, ROLES.MEMBER],
        role: ROLES.AUDITOR,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    // 1. Dry-run must write nothing
    const drySummary = await run001({ dryRun: true });
    assert.ok(drySummary.users.updated >= 1, 'Dry-run should detect legacy user to migrate');
    const legacyAfterDry = await usersCol.findOne({ _id: legacyId });
    assert.equal(legacyAfterDry.roles, undefined, 'Dry-run must NOT mutate raw document');
    console.log('PASS: 001-rbac-v2 dry-run writes nothing');

    // 2. Real migration backfills roles[], computes mirror role, skips migrated users, preserves password
    const applySummary = await run001({ dryRun: false });
    assert.ok(applySummary.users.updated >= 1, 'Migration must update legacy user');
    assert.ok(applySummary.users.skipped >= 1, 'Migration must skip users already having roles');

    const legacyAfter = await usersCol.findOne({ _id: legacyId });
    assert.deepEqual(legacyAfter.roles, [ROLES.IMAM, ROLES.MEMBER]);
    assert.equal(legacyAfter.role, ROLES.IMAM);
    assert.equal(legacyAfter.password, preservedHash, 'Migration must never alter password hash');

    const alreadyMigratedAfter = await usersCol.findOne({ _id: migratedId });
    assert.deepEqual(alreadyMigratedAfter.roles, [ROLES.AUDITOR, ROLES.MEMBER]);
    console.log('PASS: 001-rbac-v2 backfills legacy users & skips already-migrated accounts');

    // 3. Idempotent re-run modifies 0 documents
    const rerunSummary = await run001({ dryRun: false });
    assert.equal(rerunSummary.users.updated, 0, 'Idempotent rerun must update 0 users');
    console.log('PASS: 001-rbac-v2 second run is idempotent (0 updated)');
  } finally {
    await usersCol.deleteMany({ _id: { $in: [legacyId, migratedId] } });
    await closeDB();
  }

  console.log('\nMigration Summary: 3/3 passed');
};

main().catch((err) => {
  console.error('migration.test crashed:', err);
  process.exit(1);
});
