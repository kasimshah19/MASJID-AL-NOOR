import asyncHandler from '../utils/asyncHandler.js';
import {
  findAnnouncementById,
  listAnnouncements,
} from '../services/announcements.service.js';

/**
 * @route   GET /api/announcements
 * @desc    Get paginated public announcements
 * @access  Public
 */
export const getAnnouncements = asyncHandler(async (req, res) => {
  const { items, pagination } = await listAnnouncements(req.query);
  res.status(200).json({
    success: true,
    data: items,
    pagination,
  });
});

/**
 * @route   GET /api/announcements/:id
 * @desc    Get single announcement by ID
 * @access  Public
 */
export const getAnnouncementById = asyncHandler(async (req, res) => {
  const data = await findAnnouncementById(req.params.id);
  res.status(200).json({
    success: true,
    data,
  });
});
