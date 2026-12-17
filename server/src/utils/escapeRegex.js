/**
 * Escape RegExp metacharacters so user-provided search strings cannot trigger
 * ReDoS or unintended regex matching when passed to MongoDB $regex.
 */
export const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
