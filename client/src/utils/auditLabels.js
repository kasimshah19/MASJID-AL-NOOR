/**
 * Human-readable labels for backend AuditLog action keys.
 */
export const AUDIT_ACTION_LABELS = Object.freeze({
  'auth.register': 'Account registered',
  'auth.login': 'Signed in',
  'auth.login_failed': 'Failed login attempt',
  'auth.logout': 'Signed out',
  'auth.password_changed': 'Changed own password',
  'profile.updated': 'Updated own profile',
  'users.created': 'Created user account',
  'users.updated': 'Updated user details',
  'users.roles_changed': 'Updated user roles',
  'users.status_changed': 'Changed account status',
  'users.password_reset': 'Reset user password',
  'prayers.updated': 'Updated prayer timings',
  'announcements.created': 'Published announcement',
  'announcements.updated': 'Edited announcement',
  'announcements.deleted': 'Moved announcement to Deleted',
  'announcements.restored': 'Restored announcement',
  'settings.updated': 'Updated masjid settings',
  'settings.image_uploaded': 'Uploaded masjid image',
  'settings.image_removed': 'Removed masjid image',
  'access.denied': 'Access denied (403)',
});

export const getAuditActionLabel = (action) =>
  AUDIT_ACTION_LABELS[action] || action || 'Unknown action';
