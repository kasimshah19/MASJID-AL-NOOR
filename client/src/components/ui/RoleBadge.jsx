import { ROLE_LABELS, ROLES } from '../../config/permissions.js';
import Badge from './Badge.jsx';

const ROLE_VARIANTS = {
  [ROLES.ADMIN]: 'accent',
  [ROLES.IMAM]: 'primary',
  [ROLES.COMMITTEE]: 'info',
  [ROLES.TREASURER]: 'success',
  [ROLES.AUDITOR]: 'warning',
  [ROLES.TEACHER]: 'primary',
  [ROLES.VOLUNTEER]: 'info',
  [ROLES.PARENT]: 'warning',
  [ROLES.MEMBER]: 'neutral',
};

/**
 * Standardized role badge with consistent label and color token for all 9 RBAC roles.
 */
const RoleBadge = ({ role, className = '' }) => {
  if (!role) return null;
  return (
    <Badge variant={ROLE_VARIANTS[role] || 'neutral'} className={className}>
      {ROLE_LABELS[role] || role}
    </Badge>
  );
};

export default RoleBadge;
