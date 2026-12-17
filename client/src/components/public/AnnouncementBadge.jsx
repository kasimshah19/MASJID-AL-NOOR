import { getAnnouncementMeta } from '../../utils/announcementMeta.js';
import Badge from '../ui/Badge.jsx';

/**
 * Consistent category badge for announcements.
 */
const AnnouncementBadge = ({ category }) => {
  if (!category) return null;
  const meta = getAnnouncementMeta(category);
  return <Badge variant={meta.badgeVariant}>{meta.label}</Badge>;
};

export default AnnouncementBadge;
