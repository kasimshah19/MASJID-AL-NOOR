import { ROLES } from '../../config/permissions.js';
import Badge from './Badge.jsx';

const ROLE_VARIANTS = {
  [ROLES.ADMIN]: 'accent',
  [ROLES.IMAM]: 'primary',
  [ROLES.MEMBER]: 'neutral',
};

/**
 * Standardized role badge with one consistent color token per role.
 * Props: role (ADMIN|IMAM|MEMBER), className.
 */
const RoleBadge = ({ role, className = '' }) => {
  if (!role) return null;
  return (
    <Badge variant={ROLE_VARIANTS[role] || 'neutral'} className={className}>
      {role}
    </Badge>
  );
};

export default RoleBadge;
