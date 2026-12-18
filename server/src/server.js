import env from './config/env.js';
import connectDB, { closeDB } from './config/db.js';
import { ensureRbacReady, stopRoleCacheRefreshTimer } from './services/rbac.service.js';
import { assertIslamicCalendarSupported } from './lib/hijri.js';
import { verifyPrayerSettingsAtStartup } from './services/prayerSettings.service.js';
import { warmPrayerCalcCache } from './services/prayerCalc/prayerCalc.service.js';
import app from './app.js';

const SHUTDOWN_FORCE_MS = 10_000;

let server = null;
let isShuttingDown = false;

const shutdown = (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.info(`Received ${signal}. Closing HTTP server and database connection...`);

  const forceTimer = setTimeout(() => {
    console.error('Forced exit after shutdown timeout');
    process.exit(1);
  }, SHUTDOWN_FORCE_MS);
  forceTimer.unref();

  const finish = async () => {
    stopRoleCacheRefreshTimer();
    try {
      await closeDB();
    } catch (err) {
      console.error('Error closing database during shutdown:', err.message);
      process.exit(1);
    }
    process.exit(exitCode);
  };

  if (server) {
    server.close(finish);
  } else {
    finish();
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('SIGINT', () => shutdown('SIGINT', 0));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
  shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  shutdown('uncaughtException', 1);
});

/**
 * Connect to MongoDB Atlas first, then start accepting HTTP requests.
 */
const startServer = async () => {
  assertIslamicCalendarSupported();
  await connectDB();
  await ensureRbacReady();
  const prayerSettings = await verifyPrayerSettingsAtStartup();

  server = app.listen(env.port, () => {
    if (!env.isTest) {
      console.info(`Server running in ${env.nodeEnv} mode on port ${env.port}`);
    }
    warmPrayerCalcCache(prayerSettings);
  });
};

startServer();
