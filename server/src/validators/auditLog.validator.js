import { z } from 'zod';
import {
  AUDIT_ACTION_VALUES,
  AUDIT_OUTCOME_VALUES,
} from '../config/constants.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const MAX_RANGE_MS = 366 * 24 * 60 * 60 * 1000;

export const auditLogIdParamsSchema = z
  .object({
    id: z.string().regex(OBJECT_ID_REGEX, 'Invalid audit log ID'),
  })
  .strict();

export const listAuditLogsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    action: z.enum(AUDIT_ACTION_VALUES).optional(),
    actor: z.string().regex(OBJECT_ID_REGEX, 'Invalid actor user ID').optional(),
    entityType: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid entityType filter')
      .optional(),
    entityId: z.string().trim().min(1).max(100).optional(),
    outcome: z.enum(AUDIT_OUTCOME_VALUES).optional(),
    from: z.string().datetime({ offset: true }).optional(),
    to: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.from && data.to) {
      const fromMs = new Date(data.from).getTime();
      const toMs = new Date(data.to).getTime();
      if (fromMs > toMs) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['from'],
          message: '"from" date must be earlier than or equal to "to" date',
        });
      } else if (toMs - fromMs > MAX_RANGE_MS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['to'],
          message: 'Date range cannot exceed 366 days',
        });
      }
    }
  });
