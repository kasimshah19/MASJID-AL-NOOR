import { ROLE_LABELS, extractUserRoles } from '../../config/permissions.js';
import Badge from './Badge.jsx';
import RoleBadge from './RoleBadge.jsx';

/**
 * Renders all roles assigned to a user, ordered primary-first.
 * Caps visible badges at `maxVisible` (default 3) with an accessible `+N` overflow badge.
 */
const RoleBadges = ({
  roles,
  user,
  maxVisible = 3,
  className = '',
  emptyLabel = 'No roles',
}) => {
  const orderedRoles = extractUserRoles(roles ?? user);

  if (orderedRoles.length === 0) {
    return (
      <span className={`text-xs text-ink-muted ${className}`}>{emptyLabel}</span>
    );
  }

  const visible = orderedRoles.slice(0, maxVisible);
  const hidden = orderedRoles.slice(maxVisible);
  const hiddenTooltip = hidden.map((r) => ROLE_LABELS[r] || r).join(', ');

  return (
    <div className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      {visible.map((roleKey) => (
        <RoleBadge key={roleKey} role={roleKey} />
      ))}
      {hidden.length > 0 && (
        <span
          title={`Also holds: ${hiddenTooltip}`}
          aria-label={`Plus ${hidden.length} more roles: ${hiddenTooltip}`}
        >
          <Badge variant="neutral">+{hidden.length}</Badge>
        </span>
      )}
    </div>
  );
};

export default RoleBadges;
