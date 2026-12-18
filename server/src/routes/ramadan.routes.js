import { Router } from 'express';
import { publicReadLimiter } from '../middleware/rateLimiters.js';
import validate from '../middleware/validate.js';
import { ramadanQuerySchema } from '../validators/calendar.validator.js';
import { getRamadan } from '../controllers/ramadan.controller.js';

const router = Router();

router.get('/', publicReadLimiter, validate({ query: ramadanQuerySchema }), getRamadan);

export default router;
