import env from '../config/env.js';
import connectDB, { closeDB } from '../config/db.js';
import User from '../models/User.js';
import Role from '../models/Role.js';
import AuditLog from '../models/AuditLog.js';
import StoredFile from '../models/StoredFile.js';
import PrayerTime from '../models/PrayerTime.js';
import PrayerSettings from '../models/PrayerSettings.js';
import PrayerOverride from '../models/PrayerOverride.js';
import HijriMonthStart from '../models/HijriMonthStart.js';
import SpecialTiming from '../models/SpecialTiming.js';
import PrayerCalcCache from '../models/PrayerCalcCache.js';
import Announcement from '../models/Announcement.js';
import MasjidSettings from '../models/MasjidSettings.js';

/**
 * Explicitly synchronize Mongoose indexes when autoIndex is disabled in production.
 * Run manually via: npm run db:indexes
 */
const syncAllIndexes = async () => {
  await connectDB();
  const models = [
    User,
    Role,
    AuditLog,
    StoredFile,
    PrayerTime,
    PrayerSettings,
    PrayerOverride,
    HijriMonthStart,
    SpecialTiming,
    PrayerCalcCache,
    Announcement,
    MasjidSettings,
  ];

  for (const model of models) {
    await model.syncIndexes();
    if (!env.isTest) {
      console.info(`Synced indexes for ${model.modelName}`);
    }
  }

  await closeDB();
  process.exit(0);
};

syncAllIndexes().catch(async (error) => {
  console.error('Index sync failed:', error.message);
  await closeDB();
  process.exit(1);
});
