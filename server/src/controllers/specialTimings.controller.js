import asyncHandler from '../utils/asyncHandler.js';
import { sendJsonWithEtag } from '../utils/etag.js';
import {
  deleteSpecialTiming,
  listAdminSpecialTimings,
  listPublicSpecialTimings,
  upsertSpecialTiming,
} from '../services/specialTimings.service.js';

export const getPublicSpecialTimings = asyncHandler(async (req, res) => {
  const data = await listPublicSpecialTimings();
  return sendJsonWithEtag(req, res, { success: true, data });
});

export const getAdminSpecialTimings = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const data = await listAdminSpecialTimings();
  res.status(200).json({ success: true, data });
});

export const putSpecialTiming = asyncHandler(async (req, res) => {
  const data = await upsertSpecialTiming(
    req.params.type,
    req.params.hijriYear,
    req.body,
    req.user,
    req
  );
  res.status(200).json({ success: true, data });
});

export const removeSpecialTiming = asyncHandler(async (req, res) => {
  const data = await deleteSpecialTiming(
    req.params.type,
    req.params.hijriYear,
    req.user,
    req
  );
  res.status(200).json({ success: true, data });
});
