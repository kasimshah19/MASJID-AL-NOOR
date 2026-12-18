import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions.js';
import {
  protect,
  requirePasswordChangeResolved,
  requirePermission,
} from '../middleware/auth.js';
import {
  getPermissionCatalog,
  getRoles,
} from '../controllers/roles.controller.js';

const router = Router();

router.use(
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.ROLES_READ)
);

router.get('/', getRoles);
router.get('/permissions', getPermissionCatalog);

export default router;
