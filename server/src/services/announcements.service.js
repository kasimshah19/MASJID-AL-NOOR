import env from '../config/env.js';
import {
  ANNOUNCEMENT_CATEGORIES_MAP,
  AUDIT_ACTIONS,
} from '../config/constants.js';
import { PERMISSIONS } from '../config/permissions.js';
import { canAccess } from '../lib/access.js';
import Announcement from '../models/Announcement.js';
import ApiError from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { getStartOfTodayInTimeZone } from '../utils/prayerSchedule.js';
import { recordAudit } from './audit.service.js';

/**
 * Plain-text content safety policy:
 * Announcement title and content are stored and returned verbatim as plain text.
 * Frontends render fields strictly as text nodes and never use dangerouslySetInnerHTML.
 */

const normalizeEventDateTimestamp = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
};

/**
 * Resource loader for `requireAccess` middleware on announcement mutations.
 */
export const loadActiveAnnouncement = async (id) => {
  const announcement = await Announcement.findById(id);
  if (!announcement) {
    throw ApiError.notFound('Announcement not found');
  }
  return announcement;
};

/**
 * List active (non-deleted) announcements with optional filters, search, and ?mine=true.
 * Populates author with `name` only (never exposing email, roles, or phone).
 */
export const listAnnouncements = async (
  { page, limit, category, search, upcoming, mine, sort },
  currentUser = null
) => {
  const filter = {};

  if (upcoming) {
    if (category && category !== ANNOUNCEMENT_CATEGORIES_MAP.PROGRAM) {
      return {
        items: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 0,
        },
      };
    }
    filter.category = ANNOUNCEMENT_CATEGORIES_MAP.PROGRAM;
    filter.eventDate = {
      $gte: getStartOfTodayInTimeZone(new Date(), env.tz),
    };
  } else if (category) {
    filter.category = category;
  }

  // `mine=true` scopes to the logged-in user's own announcements; ignored for guests.
  if (mine && currentUser?._id) {
    filter.author = currentUser._id;
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: safeRegex }, { content: safeRegex }];
  }

  const sortOrder =
    sort === 'eventDate' && upcoming
      ? { eventDate: 1, createdAt: -1 }
      : { isPinned: -1, createdAt: -1 };

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Announcement.find(filter)
      .sort(sortOrder)
      .skip(skip)
      .limit(limit)
      .select('-__v')
      .populate('author', 'name')
      .lean(),
    Announcement.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/**
 * List soft-deleted announcements for moderation trash recovery.
 */
export const listDeletedAnnouncements = async ({ page = 1, limit = 20 } = {}) => {
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Announcement.find({})
      .onlyDeleted()
      .sort({ deletedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .select('-__v')
      .populate('author', 'name')
      .populate('deletedBy', 'name')
      .lean(),
    Announcement.countDocuments({}).onlyDeleted(),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/**
 * Fetch a single active announcement by ID, populating author name only.
 */
export const findAnnouncementById = async (id) => {
  const announcement = await Announcement.findById(id)
    .select('-__v')
    .populate('author', 'name')
    .lean();

  if (!announcement) {
    throw ApiError.notFound('Announcement not found');
  }

  return announcement;
};

/**
 * Create an announcement with author forced to the authenticated actor.
 */
export const createAnnouncement = async (payload, actor, req = null) => {
  const actorId = actor?._id || actor?.id;
  const doc = await Announcement.create({
    title: payload.title,
    content: payload.content,
    category: payload.category,
    isPinned: payload.isPinned,
    ...(payload.eventDate !== null && payload.eventDate !== undefined
      ? { eventDate: payload.eventDate }
      : {}),
    author: actorId,
  });

  await doc.populate('author', 'name');

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.ANNOUNCEMENTS_CREATED,
    entityType: 'Announcement',
    entityId: doc._id,
    metadata: { category: doc.category, isPinned: doc.isPinned },
  });

  return doc.toJSON();
};

/**
 * Update an active announcement using the unified `canAccess` policy helper.
 * `author` and `createdAt` can never change; skips write and audit when unchanged.
 */
export const updateAnnouncement = async (
  id,
  payload,
  actor,
  req = null,
  preloadedDoc = null
) => {
  const announcement = preloadedDoc || (await loadActiveAnnouncement(id));

  if (
    !canAccess(
      actor,
      {
        any: PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY,
        own: PERMISSIONS.ANNOUNCEMENTS_UPDATE_OWN,
      },
      announcement,
      'announcement'
    )
  ) {
    throw ApiError.forbidden('You do not have permission to perform this action');
  }

  const changedFields = [];

  if (payload.title !== undefined && payload.title !== announcement.title) {
    announcement.title = payload.title;
    changedFields.push('title');
  }

  if (payload.content !== undefined && payload.content !== announcement.content) {
    announcement.content = payload.content;
    changedFields.push('content');
  }

  if (payload.category !== undefined && payload.category !== announcement.category) {
    announcement.category = payload.category;
    changedFields.push('category');
  }

  if (payload.isPinned !== undefined && payload.isPinned !== announcement.isPinned) {
    announcement.isPinned = payload.isPinned;
    changedFields.push('isPinned');
  }

  if (payload.eventDate !== undefined) {
    const currentTs = normalizeEventDateTimestamp(announcement.eventDate);
    const nextTs = normalizeEventDateTimestamp(payload.eventDate);
    if (currentTs !== nextTs) {
      announcement.eventDate =
        payload.eventDate === null ? undefined : payload.eventDate;
      changedFields.push('eventDate');
    }
  }

  if (changedFields.length === 0) {
    await announcement.populate('author', 'name');
    return announcement.toJSON();
  }

  await announcement.save();
  await announcement.populate('author', 'name');

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.ANNOUNCEMENTS_UPDATED,
    entityType: 'Announcement',
    entityId: announcement._id,
    metadata: { changedFields },
  });

  return announcement.toJSON();
};

/**
 * Soft-delete an announcement (sets deletedAt + deletedBy; recoverable from trash).
 */
export const deleteAnnouncement = async (id, actor, req = null) => {
  const announcement = await Announcement.findById(id);
  if (!announcement) {
    throw ApiError.notFound('Announcement not found');
  }

  const actorId = actor?._id || actor?.id || null;
  const authorId = announcement.author ? String(announcement.author) : null;

  await announcement.softDelete(actorId);

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.ANNOUNCEMENTS_DELETED,
    entityType: 'Announcement',
    entityId: announcement._id,
    metadata: { authorId },
  });

  return { id: String(announcement._id) };
};

/**
 * Restore a soft-deleted announcement back into public and dashboard listings.
 */
export const restoreAnnouncement = async (id, actor, req = null) => {
  const announcement = await Announcement.findOne({ _id: id }).onlyDeleted();
  if (!announcement) {
    throw ApiError.notFound('Deleted announcement not found');
  }

  await announcement.restore();
  await announcement.populate('author', 'name');

  await recordAudit({
    req,
    actor,
    action: AUDIT_ACTIONS.ANNOUNCEMENTS_RESTORED,
    entityType: 'Announcement',
    entityId: announcement._id,
    metadata: {
      authorId: announcement.author?._id
        ? String(announcement.author._id)
        : null,
    },
  });

  return announcement.toJSON();
};
