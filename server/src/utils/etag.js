import crypto from 'node:crypto';

/**
 * Send JSON response with strong SHA-256 ETag and `Cache-Control: no-cache`,
 * returning 304 Not Modified when `If-None-Match` matches.
 * Callers can pass a clock-stable `etagSource` so volatile millisecond timestamps
 * do not defeat 304 revalidation across immediate sequential polls.
 */
export const sendJsonWithEtag = (req, res, payload, etagSource = payload) => {
  const hash = crypto
    .createHash('sha256')
    .update(JSON.stringify(etagSource))
    .digest('base64url');
  const etag = `"${hash}"`;

  res.set('Cache-Control', 'no-cache');
  res.set('ETag', etag);

  const clientTag = req.headers['if-none-match'];
  if (clientTag) {
    const normalizedTags = clientTag
      .split(',')
      .map((t) => t.trim().replace(/^W\//, ''));
    if (
      normalizedTags.includes(etag) ||
      normalizedTags.includes(hash) ||
      normalizedTags.includes('*')
    ) {
      return res.status(304).end();
    }
  }

  return res.status(200).json(payload);
};
