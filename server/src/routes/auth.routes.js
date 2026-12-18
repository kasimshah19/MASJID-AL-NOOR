import { Router } from 'express';
import validate from '../middleware/validate.js';
import { optionalAuth, protect } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { loginSchema, registerSchema } from '../validators/user.validator.js';
import { getMe, login, logout, register } from '../controllers/auth.controller.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/logout', optionalAuth, logout);
router.get('/me', protect, getMe);

export default router;
