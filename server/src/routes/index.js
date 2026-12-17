import { Router } from 'express';

const router = Router();

/**
 * @route   GET /api/health
 * @desc    Verify API availability
 * @access  Public
 */
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'MASJID AL-NOOR API is running',
  });
});

// Feature route modules will be mounted here in future phases
// e.g. router.use('/auth', authRoutes);

export default router;
