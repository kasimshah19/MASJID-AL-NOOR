import asyncHandler from '../utils/asyncHandler.js';
import { sendJsonWithEtag } from '../utils/etag.js';
import {
  deleteConfirmation,
  getConfirmationsWithExpected,
  getHijriCalendarMonthGrid,
  getHijriTodaySummary,
  upsertConfirmation,
} from '../services/calendar.service.js';

export const getHijriCalendar = asyncHandler(async (req, res) => {
  const data = await getHijriCalendarMonthGrid({
    year: req.query.year || null,
    month: req.query.month || null,
    includeSunnahFasts: req.query.includeSunnahFasts !== 'false',
  });
  return sendJsonWithEtag(req, res, { success: true, data });
});

export const getHijriToday = asyncHandler(async (req, res) => {
  const data = await getHijriTodaySummary();
  return sendJsonWithEtag(req, res, { success: true, data });
});

export const getCalendarConfirmations = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const data = await getConfirmationsWithExpected();
  res.status(200).json({ success: true, data });
});

export const putCalendarConfirmation = asyncHandler(async (req, res) => {
  const data = await upsertConfirmation(
    req.params.hijriYear,
    req.params.hijriMonth,
    req.body,
    req.user,
    req
  );
  res.status(200).json({ success: true, data });
});

export const deleteCalendarConfirmation = asyncHandler(async (req, res) => {
  const data = await deleteConfirmation(
    req.params.hijriYear,
    req.params.hijriMonth,
    req.user,
    req
  );
  res.status(200).json({ success: true, data });
});
