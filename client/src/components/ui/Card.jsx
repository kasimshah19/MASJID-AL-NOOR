/**
 * Surface container card using design-system border and background tokens.
 * Props: padding ('none'|'sm'|'md'|'lg'), className, children.
 */
const PADDING_CLASSES = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
};

const Card = ({ padding = 'md', className = '', children }) => {
  return (
    <div
      className={`rounded-2xl border border-border bg-surface-card shadow-sm ${
        PADDING_CLASSES[padding] || PADDING_CLASSES.md
      } ${className}`}
    >
      {children}
    </div>
  );
};

export default Card;
