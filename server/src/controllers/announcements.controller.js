import asyncHandler from '../utils/asyncHandler.js';
import {
  createAnnouncement as createAnnouncementService,
  deleteAnnouncement as deleteAnnouncementService,
  findAnnouncementById,
  listAnnouncements,
  listDeletedAnnouncements,
  restoreAnnouncement as restoreAnnouncementService,
  updateAnnouncement as updateAnnouncementService,
} from '../services/announcements.service.js';

/**
 * @route   GET /api/announcements
 * @desc    Get paginated public active announcements (supports ?mine=true for authenticated users)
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
 * @route   GET /api/announcements/trash
 * @desc    Get paginated soft-deleted announcements for admin restoration
 * @access  Private (announcements.restore)
 */
export const getDeletedAnnouncements = asyncHandler(async (req, res) => {
  const { items, pagination } = await listDeletedAnnouncements(req.query);
  res.set('Cache-Control', 'no-store');
  res.status(200).json({
    success: true,
    data: items,
    pagination,
  });
});

/**
 * @route   GET /api/announcements/:id
 * @desc    Get single active announcement by ID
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
 * @access  Private (announcements.create)
 */
export const createAnnouncement = asyncHandler(async (req, res) => {
  const data = await createAnnouncementService(req.body, req.user, req);
  res.status(201).json({
    success: true,
    data,
  });
});

/**
 * @route   PATCH /api/announcements/:id
 * @desc    Update an announcement (ownership enforced via requireAccess + canAccess)
 * @access  Private (announcements.update_own | announcements.update_any)
 */
export const updateAnnouncement = asyncHandler(async (req, res) => {
  const data = await updateAnnouncementService(
    req.params.id,
    req.body,
    req.user,
    req,
    req.resource
  );
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @route   DELETE /api/announcements/:id
 * @desc    Soft-delete an announcement (recoverable via trash)
 * @access  Private (announcements.delete_any)
 */
export const deleteAnnouncement = asyncHandler(async (req, res) => {
  await deleteAnnouncementService(req.params.id, req.user, req);
  res.status(200).json({
    success: true,
    message: 'Announcement deleted',
  });
});

/**
 * @route   POST /api/announcements/:id/restore
 * @desc    Restore a soft-deleted announcement
 * @access  Private (announcements.restore)
 */
export const restoreAnnouncement = asyncHandler(async (req, res) => {
  const data = await restoreAnnouncementService(req.params.id, req.user, req);
  res.status(200).json({
    success: true,
    data,
  });
});
