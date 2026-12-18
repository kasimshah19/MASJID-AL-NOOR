import { Router } from 'express';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { DB_STATES } from '../config/constants.js';
import authRoutes from './auth.routes.js';
import profileRoutes from './profile.routes.js';
import usersRoutes from './users.routes.js';
import rolesRoutes from './roles.routes.js';
import auditLogsRoutes from './auditLogs.routes.js';
import settingsRoutes from './settings.routes.js';
import prayerTimesRoutes from './prayerTimes.routes.js';
import prayerSettingsRoutes from './prayerSettings.routes.js';
import prayerOverridesRoutes from './prayerOverrides.routes.js';
import ramadanRoutes from './ramadan.routes.js';
import calendarRoutes from './calendar.routes.js';
import specialTimingsRoutes from './specialTimings.routes.js';
import displayRoutes from './display.routes.js';
import announcementsRoutes from './announcements.routes.js';
import devRoutes from './dev.routes.js';

const router = Router();

/**
 * @route   GET /api/health
 * @desc    Lightweight liveness probe (no secrets, versions, or env details)
 * @access  Public
 */
router.get('/health', (_req, res) => {
  const dbState =
    mongoose.connection.readyState === 1
      ? DB_STATES.CONNECTED
      : DB_STATES.DISCONNECTED;

  res.status(200).json({
    success: true,
    message: 'MASJID AL-NOOR API is running',
    data: {
      uptime: Math.floor(process.uptime()),
      db: dbState,
    },
  });
});

/**
 * @route   GET /api/health/ready
 * @desc    Readiness probe that actively pings MongoDB (used by Render)
 * @access  Public
 */
router.get('/health/ready', async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      return res.status(503).json({ success: false, status: 'not_ready' });
    }
    await mongoose.connection.db.admin().ping();
    return res.status(200).json({ success: true, status: 'ready' });
  } catch {
    return res.status(503).json({ success: false, status: 'not_ready' });
  }
});

const SUB_ROUTERS = [
  { prefix: '/auth', router: authRoutes },
  { prefix: '/profile', router: profileRoutes },
  { prefix: '/users', router: usersRoutes },
  { prefix: '/roles', router: rolesRoutes },
  { prefix: '/audit-logs', router: auditLogsRoutes },
  { prefix: '/settings', router: settingsRoutes },
  { prefix: '/prayer-times', router: prayerTimesRoutes },
  { prefix: '/prayer-settings', router: prayerSettingsRoutes },
  { prefix: '/prayer-overrides', router: prayerOverridesRoutes },
  { prefix: '/ramadan', router: ramadanRoutes },
  { prefix: '/calendar', router: calendarRoutes },
  { prefix: '/special-timings', router: specialTimingsRoutes },
  { prefix: '/display', router: displayRoutes },
  { prefix: '/announcements', router: announcementsRoutes },
];

for (const entry of SUB_ROUTERS) {
  router.use(entry.prefix, entry.router);
}

// Dev-only RBAC & debug probe routes — never mounted in production
if (!env.isProd) {
  router.use('/dev', devRoutes);
}

/**
 * Introspect every registered Express API endpoint ("METHOD /api/path")
 * directly from live router stacks so rbac.matrix.test.js fails if a new route is untested.
 */
export const listRegisteredApiRoutes = () => {
  const discovered = [];

  for (const layer of router.stack || []) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) =>
        m.toUpperCase()
      );
      for (const method of methods) {
        discovered.push(`${method} /api${layer.route.path}`);
      }
      continue;
    }

    const mounted = SUB_ROUTERS.find((entry) => entry.router === layer.handle);
    if (!mounted) continue;

    for (const subLayer of mounted.router.stack || []) {
      if (!subLayer.route) continue;
      const suffix = subLayer.route.path === '/' ? '' : subLayer.route.path;
      const fullPath = `/api${mounted.prefix}${suffix}`;
      const methods = Object.keys(subLayer.route.methods || {}).map((m) =>
        m.toUpperCase()
      );
      for (const method of methods) {
        discovered.push(`${method} ${fullPath}`);
      }
    }
  }

  return discovered;
};

export default router;
