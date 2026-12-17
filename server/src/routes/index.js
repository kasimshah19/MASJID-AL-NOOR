import { Router } from 'express';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { DB_STATES } from '../config/constants.js';
import authRoutes from './auth.routes.js';
import profileRoutes from './profile.routes.js';
import usersRoutes from './users.routes.js';
import settingsRoutes from './settings.routes.js';
import prayerTimesRoutes from './prayerTimes.routes.js';
import announcementsRoutes from './announcements.routes.js';
import devRoutes from './dev.routes.js';

const router = Router();

/**
 * @route   GET /api/health
 * @desc    Verify API availability, uptime, and database state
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

router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/users', usersRoutes);
router.use('/settings', settingsRoutes);
router.use('/prayer-times', prayerTimesRoutes);
router.use('/announcements', announcementsRoutes);

// Dev-only RBAC probe routes — never mounted in production
if (!env.isProd) {
  router.use('/dev', devRoutes);
}

export default router;
