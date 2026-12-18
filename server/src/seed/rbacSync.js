import connectDB, { closeDB } from '../config/db.js';
import { syncRbac } from '../services/rbac.service.js';

const run = async () => {
  await connectDB();
  try {
    const summary = await syncRbac();
    console.info(
      `RBAC sync complete: ${summary.created} created, ${summary.updated} updated, ${summary.unchanged} unchanged.`
    );
  } finally {
    await closeDB();
  }
};

run().catch((err) => {
  console.error(`RBAC sync failed: ${err.message}`);
  process.exit(1);
});
