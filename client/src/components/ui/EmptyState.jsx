/**
 * Empty state placeholder card.
 * Props: title, description, action (optional ReactNode).
 */
const EmptyState = ({
  title = 'Nothing here yet',
  description = 'Check back soon for updates.',
  action,
}) => {
  return (
    <div className="rounded-2xl border border-dashed border-border-strong bg-surface-card p-8 text-center space-y-2">
      <p className="text-base font-semibold text-ink">{title}</p>
      <p className="text-sm text-ink-muted">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
};

export default EmptyState;
