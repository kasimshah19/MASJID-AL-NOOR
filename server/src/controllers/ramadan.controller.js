import asyncHandler from '../utils/asyncHandler.js';
import { sendJsonWithEtag } from '../utils/etag.js';
import { getRamadanCalendar } from '../services/ramadan.service.js';

export const getRamadan = asyncHandler(async (req, res) => {
  const data = await getRamadanCalendar(req.query.hijriYear || null);
  return sendJsonWithEtag(req, res, { success: true, data });
});
