import env from '../config/env.js';
import { ANNOUNCEMENT_CATEGORIES_MAP } from '../config/constants.js';
import { PERMISSIONS, hasPermission } from '../config/permissions.js';
import Announcement from '../models/Announcement.js';
import ApiError from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { getStartOfTodayInTimeZone } from '../utils/prayerSchedule.js';

/**
 * Plain-text content safety policy:
 * Announcement title and content are stored and returned verbatim as plain text.
 * We intentionally do not strip or HTML-encode characters on write (which would
 * corrupt legitimate text like "5 < 10" or quotes); instead, all frontend UIs
 * must render fields purely as React text nodes and never use dangerouslySetInnerHTML.
 */

const normalizeEventDateTimestamp = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
};

/**
 * List announcements with optional filters, search, and server-side ownership filter.
 * Populates author with `name` only (never exposing email, role, or phone).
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
 * Fetch a single announcement by ID, populating author name only.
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
export const createAnnouncement = async (payload, actor) => {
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

  console.info(`[AUDIT] ${actorId} created announcement ${doc._id}`);

  return doc.toJSON();
};

/**
 * Update an announcement while enforcing ownership for non-ADMIN editors.
 * `author` and `createdAt` can never change; skips write and audit when unchanged.
 */
export const updateAnnouncement = async (id, payload, actor) => {
  const announcement = await Announcement.findById(id);
  if (!announcement) {
    throw ApiError.notFound('Announcement not found');
  }

  const actorId = actor?._id || actor?.id;
  const canEditAny = hasPermission(actor?.role, PERMISSIONS.ANNOUNCEMENT_EDIT_ANY);

  if (!canEditAny && String(announcement.author) !== String(actorId)) {
    throw ApiError.forbidden('You can only edit your own announcements');
  }

  let hasChanges = false;

  if (payload.title !== undefined && payload.title !== announcement.title) {
    announcement.title = payload.title;
    hasChanges = true;
  }

  if (payload.content !== undefined && payload.content !== announcement.content) {
    announcement.content = payload.content;
    hasChanges = true;
  }

  if (payload.category !== undefined && payload.category !== announcement.category) {
    announcement.category = payload.category;
    hasChanges = true;
  }

  if (payload.isPinned !== undefined && payload.isPinned !== announcement.isPinned) {
    announcement.isPinned = payload.isPinned;
    hasChanges = true;
  }

  if (payload.eventDate !== undefined) {
    const currentTs = normalizeEventDateTimestamp(announcement.eventDate);
    const nextTs = normalizeEventDateTimestamp(payload.eventDate);
    if (currentTs !== nextTs) {
      announcement.eventDate = payload.eventDate === null ? undefined : payload.eventDate;
      hasChanges = true;
    }
  }

  if (!hasChanges) {
    await announcement.populate('author', 'name');
    return announcement.toJSON();
  }

  await announcement.save();
  await announcement.populate('author', 'name');

  console.info(`[AUDIT] ${actorId} updated announcement ${announcement._id}`);

  return announcement.toJSON();
};

/**
 * Hard-delete an announcement (ADMIN permission enforced at route middleware).
 */
export const deleteAnnouncement = async (id, actor) => {
  const announcement = await Announcement.findById(id);
  if (!announcement) {
    throw ApiError.notFound('Announcement not found');
  }

  const actorId = actor?._id || actor?.id;
  const authorId = announcement.author;

  await announcement.deleteOne();

  console.info(
    `[AUDIT] ${actorId} deleted announcement ${announcement._id} (author ${authorId})`
  );

  return { id: String(announcement._id) };
};
