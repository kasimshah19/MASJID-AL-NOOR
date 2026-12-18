import asyncHandler from '../utils/asyncHandler.js';
import { sendJsonWithEtag } from '../utils/etag.js';
import { getTvDisplayPayload } from '../services/display.service.js';

export const getTvDisplay = asyncHandler(async (req, res) => {
  const data = await getTvDisplayPayload();
  const etagSource = {
    ...data,
    serverTime: null,
    nextPrayer: data.nextPrayer
      ? {
          name: data.nextPrayer.name,
          azaanTime: data.nextPrayer.azaanTime,
          jamaatTime: data.nextPrayer.jamaatTime,
          isTomorrow: data.nextPrayer.isTomorrow,
        }
      : null,
  };
  return sendJsonWithEtag(req, res, { success: true, data }, etagSource);
});
