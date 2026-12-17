import asyncHandler from '../utils/asyncHandler.js';
import {
  createAnnouncement as createAnnouncementService,
  deleteAnnouncement as deleteAnnouncementService,
  findAnnouncementById,
  listAnnouncements,
  updateAnnouncement as updateAnnouncementService,
} from '../services/announcements.service.js';

/**
 * @route   GET /api/announcements
 * @desc    Get paginated public announcements (supports optional ?mine=true for authenticated users)
 * @access  Public
 */
export const getAnnouncements = asyncHandler(async (req, res) => {
  const { items, pagination } = await listAnnouncements(req.query, req.user);
  res.set('Cache-Control', 'no-cache');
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
  res.set('Cache-Control', 'no-cache');
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @route   POST /api/announcements
 * @desc    Create a new announcement (author forced to req.user)
 * @access  Private (ANNOUNCEMENT_CREATE)
 */
export const createAnnouncement = asyncHandler(async (req, res) => {
  const data = await createAnnouncementService(req.body, req.user);
  res.status(201).json({
    success: true,
    data,
  });
});

/**
 * @route   PATCH /api/announcements/:id
 * @desc    Update an announcement (ownership enforced inside service)
 * @access  Private (ANNOUNCEMENT_EDIT_OWN)
 */
export const updateAnnouncement = asyncHandler(async (req, res) => {
  const data = await updateAnnouncementService(req.params.id, req.body, req.user);
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @route   DELETE /api/announcements/:id
 * @desc    Permanently delete an announcement
 * @access  Private (ANNOUNCEMENT_DELETE_ANY)
 */
export const deleteAnnouncement = asyncHandler(async (req, res) => {
  await deleteAnnouncementService(req.params.id, req.user);
  res.status(200).json({
    success: true,
    message: 'Announcement deleted',
  });
});
