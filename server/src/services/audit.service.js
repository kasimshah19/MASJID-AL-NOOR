import { AUDIT_OUTCOMES } from '../config/constants.js';
import { normalizeRoleKeys } from '../lib/access.js';
import AuditLog from '../models/AuditLog.js';
import ApiError from '../utils/ApiError.js';

const SENSITIVE_KEY_REGEX =
  /pass|token|secret|cookie|authorization|email|phone|hash/i;
const MAX_STRING_LEN = 200;
const MAX_DEPTH = 3;
const MAX_ARRAY_LEN = 20;

const sanitizeValue = (value, depth = 0) => {
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    return value.length > MAX_STRING_LEN
      ? value.slice(0, MAX_STRING_LEN)
      : value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (depth >= MAX_DEPTH) {
    return '[MaxDepth]';
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_LEN)
      .map((item) => sanitizeValue(item, depth + 1));
  }

  if (typeof value === 'object') {
    const out = {};
    for (const [key, nested] of Object.entries(value)) {
      if (SENSITIVE_KEY_REGEX.test(key)) {
        continue;
      }
      out[key] = sanitizeValue(nested, depth + 1);
    }
    return out;
  }

  return String(value).slice(0, MAX_STRING_LEN);
};

/**
 * Strip sensitive keys (passwords, tokens, secrets, cookies, emails, phones, hashes),
 * truncate strings to 200 chars, cap nesting depth to 3, and cap arrays at 20 items.
 */
export const sanitizeMetadata = (obj) => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return {};
  }
  return sanitizeValue(obj, 0);
};

/**
 * Append an immutable AuditLog entry.
 * Default `{ strict: false }` logs a single line without payload and never breaks user actions.
 * Reserved `{ strict: true }` rethrows for financial/ledger phases (Phase 14+).
 */
export const recordAudit = async (
  {
    req = null,
    actor = null,
    action,
    entityType,
    entityId = null,
    outcome = AUDIT_OUTCOMES.SUCCESS,
    metadata = {},
  },
  { strict = false } = {}
) => {
  try {
    const resolvedActor = actor || req?.user || null;
    const actorId = resolvedActor?._id || resolvedActor?.id || null;
    const actorName = actorId
      ? String(resolvedActor.name || 'User').slice(0, 120)
      : 'Guest';
    const actorRoles = actorId ? normalizeRoleKeys(resolvedActor) : [];

    const ip = String(req?.ip || '').slice(0, 80);
    const rawUa =
      typeof req?.get === 'function'
        ? req.get('user-agent')
        : req?.headers?.['user-agent'];
    const userAgent = String(rawUa || '').slice(0, 200);
    const requestId = String(
      req?.id || req?.headers?.['x-request-id'] || ''
    ).slice(0, 100);

    return await AuditLog.create({
      actor: actorId,
      actorName,
      actorRoles,
      action,
      entityType,
      entityId: entityId !== null && entityId !== undefined ? String(entityId) : null,
      outcome,
      metadata: sanitizeMetadata(metadata),
      ip,
      userAgent,
      requestId,
    });
  } catch (err) {
    console.error(`Audit write error: ${err.message}`);
    if (strict) {
      throw err;
    }
    return null;
  }
};

/**
 * List audit logs with strict whitelisted filters (newest first).
 */
export const listAuditLogs = async ({
  page = 1,
  limit = 20,
  action,
  actor,
  entityType,
  entityId,
  outcome,
  from,
  to,
} = {}) => {
  const filter = {};
  if (action) filter.action = action;
  if (actor) filter.actor = actor;
  if (entityType) filter.entityType = entityType;
  if (entityId) filter.entityId = entityId;
  if (outcome) filter.outcome = outcome;

  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }

  const skip = (page - 1) * limit;

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  const pages = total === 0 ? 1 : Math.ceil(total / limit);

  return {
    logs,
    pagination: {
      page,
      limit,
      total,
      pages,
    },
  };
};

/**
 * Get a single immutable audit log entry by ID.
 */
export const getAuditLogById = async (id) => {
  const log = await AuditLog.findById(id).lean();
  if (!log) {
    throw ApiError.notFound('Audit log entry not found');
  }
  return log;
};
