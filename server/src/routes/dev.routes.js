import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import { PERMISSION_VALUES, hasPermission } from '../config/permissions.js';
import { authorize, protect, requirePasswordChangeResolved } from '../middleware/auth.js';
import validate from '../middleware/validate.js';

const router = Router();

const permissionParamsSchema = z.object({
  permission: z.enum(PERMISSION_VALUES),
});

router.use(protect, requirePasswordChangeResolved);

router.get('/rbac/authenticated', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      route: 'authenticated',
      role: req.user.role,
    },
  });
});

router.get(
  '/rbac/imam-or-admin',
  authorize(ROLES.IMAM, ROLES.ADMIN),
  (req, res) => {
    res.status(200).json({
      success: true,
      data: {
        route: 'imam-or-admin',
        role: req.user.role,
      },
    });
  }
);

router.get('/rbac/admin-only', authorize(ROLES.ADMIN), (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      route: 'admin-only',
      role: req.user.role,
    },
  });
});

router.get(
  '/rbac/permission/:permission',
  validate({ params: permissionParamsSchema }),
  (req, res) => {
    const { permission } = req.params;
    res.status(200).json({
      success: true,
      data: {
        route: 'permission',
        role: req.user.role,
        permission,
        allowed: hasPermission(req.user.role, permission),
      },
    });
  }
);

// Development-only proxy/IP inspection helper (never mounted when NODE_ENV=production)
router.get('/debug-ip', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      ip: req.ip,
      ips: req.ips,
    },
  });
});

export default router;
