import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import env from '../config/env.js';
import validate from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import { loginSchema, registerSchema } from '../validators/user.validator.js';
import { getMe, login, logout, register } from '../controllers/auth.controller.js';

const router = Router();

// Brute-force protection on login and register
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.authRateLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many attempts. Please try again later.',
  },
});

router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/logout', logout);
router.get('/me', protect, getMe);

export default router;
