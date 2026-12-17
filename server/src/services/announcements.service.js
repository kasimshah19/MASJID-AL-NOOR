import Announcement from '../models/Announcement.js';
import ApiError from '../utils/ApiError.js';

/**
 * List announcements with pinned items first, newest next, and optional category filter.
 * Populates author with name only.
 */
export const listAnnouncements = async ({ page, limit, category }) => {
  const filter = category ? { category } : {};
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Announcement.find(filter)
      .sort({ isPinned: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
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
    .populate('author', 'name')
    .lean();

  if (!announcement) {
    throw ApiError.notFound('Announcement not found');
  }

  return announcement;
};
