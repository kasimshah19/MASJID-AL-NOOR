import { Router } from 'express';
import { getPrayerTimes } from '../controllers/prayerTimes.controller.js';

const router = Router();

router.get('/', getPrayerTimes);

export default router;
