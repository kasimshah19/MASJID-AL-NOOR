import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions.js';
import {
  protect,
  requirePasswordChangeResolved,
  requirePermission,
} from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  auditLogIdParamsSchema,
  listAuditLogsQuerySchema,
} from '../validators/auditLog.validator.js';
import {
  getAuditLog,
  getAuditLogActions,
  getAuditLogs,
} from '../controllers/auditLogs.controller.js';

const router = Router();

router.use(
  protect,
  requirePasswordChangeResolved,
  requirePermission(PERMISSIONS.AUDIT_LOGS_READ)
);

router.get('/actions', getAuditLogActions);

router.get(
  '/',
  validate({ query: listAuditLogsQuerySchema }),
  getAuditLogs
);

router.get(
  '/:id',
  validate({ params: auditLogIdParamsSchema }),
  getAuditLog
);

export default router;
