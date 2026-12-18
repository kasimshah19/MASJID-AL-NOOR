/**
 * Registry of resource ownership policies for policy-aware RBAC (`canAccess` / `requireAccess`).
 */

const extractUserId = (user) => {
  const id = user?._id || user?.id;
  return id ? String(id) : '';
};

/**
 * Ownership check for announcements: author ID matches authenticated user ID.
 */
export const isAnnouncementOwner = (user, announcement) => {
  const uid = extractUserId(user);
  if (!uid || !announcement) return false;
  const authorId = announcement.author?._id || announcement.author;
  return Boolean(authorId && String(authorId) === uid);
};

/**
 * Example ownership policy for Phase 21 (Parent Portal).
 * Used in Phase 10 unit tests with synthetic objects to prove policy composition.
 */
export const isGuardian = (user, student) => {
  const uid = extractUserId(user);
  if (!uid || !student || !Array.isArray(student.guardianIds)) {
    return false;
  }
  return student.guardianIds.some(
    (gid) => Boolean(gid) && String(gid?._id || gid) === uid
  );
};

export const RESOURCE_POLICIES = Object.freeze({
  announcement: Object.freeze({
    resource: 'announcement',
    ownerCheck: isAnnouncementOwner,
  }),
  student: Object.freeze({
    resource: 'student',
    ownerCheck: isGuardian,
  }),
});

export const getResourcePolicy = (policyName) =>
  policyName ? RESOURCE_POLICIES[policyName] || null : null;
