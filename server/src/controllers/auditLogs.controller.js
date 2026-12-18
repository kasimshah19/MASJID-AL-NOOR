import { AUDIT_ACTION_VALUES } from '../config/constants.js';
import { getAuditLogById, listAuditLogs } from '../services/audit.service.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Note: Viewing audit logs is intentionally not audited to avoid noisy feedback loops.
 * In Phase 17 (Welfare), viewing sensitive beneficiary records will call recordAudit explicitly.
 */

export const getAuditLogActions = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.status(200).json({
    success: true,
    data: { actions: AUDIT_ACTION_VALUES },
  });
});

export const getAuditLogs = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const { logs, pagination } = await listAuditLogs(req.validatedQuery ?? req.query);
  res.status(200).json({
    success: true,
    data: logs,
    pagination,
  });
});

export const getAuditLog = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const log = await getAuditLogById(req.params.id);
  res.status(200).json({
    success: true,
    data: log,
  });
});
