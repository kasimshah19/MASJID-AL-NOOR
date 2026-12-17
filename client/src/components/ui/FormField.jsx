import { cloneElement, isValidElement } from 'react';

/**
 * FormField wrapper wiring <label>, optional hint, validation error, and aria-describedby.
 * Props: id, label, required, hint, error, children (input/select/textarea element).
 */
const FormField = ({ id, label, required = false, hint, error, children }) => {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const enhancedChild = isValidElement(children)
    ? cloneElement(children, {
        id,
        'aria-describedby': describedBy,
        invalid: Boolean(error),
      })
    : children;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label}{' '}
          {required && (
            <span aria-hidden="true" className="text-danger-700">
              *
            </span>
          )}
        </label>
      )}
      {hint && (
        <p id={hintId} className="text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {enhancedChild}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-danger-700">
          {error}
        </p>
      )}
    </div>
  );
};

export default FormField;
