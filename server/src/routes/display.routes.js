import { Router } from 'express';
import { publicReadLimiter } from '../middleware/rateLimiters.js';
import { getTvDisplay } from '../controllers/display.controller.js';

const router = Router();

router.get('/tv', publicReadLimiter, getTvDisplay);

export default router;
