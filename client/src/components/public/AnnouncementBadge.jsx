import { ANNOUNCEMENT_CATEGORIES } from '../../config/permissions.js';
import Badge from '../ui/Badge.jsx';

const CATEGORY_VARIANTS = {
  [ANNOUNCEMENT_CATEGORIES.NOTICE]: 'warning',
  [ANNOUNCEMENT_CATEGORIES.UPDATE]: 'info',
  [ANNOUNCEMENT_CATEGORIES.PROGRAM]: 'primary',
};

/**
 * Consistent category badge for announcements.
 */
const AnnouncementBadge = ({ category }) => {
  if (!category) return null;
  return (
    <Badge variant={CATEGORY_VARIANTS[category] || 'neutral'}>{category}</Badge>
  );
};

export default AnnouncementBadge;
