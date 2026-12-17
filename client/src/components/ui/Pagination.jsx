import Button from './Button.jsx';

/**
 * Reusable pagination bar.
 * Props: page, totalPages, total, onPageChange (nextPage => void).
 */
const Pagination = ({ page = 1, totalPages = 1, total = 0, onPageChange }) => {
  const safeTotalPages = Math.max(totalPages, 1);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
      <p className="text-xs text-ink-muted">
        Page {page} of {safeTotalPages} ({total} total)
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange?.(Math.max(1, page - 1))}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange?.(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
};

export default Pagination;
