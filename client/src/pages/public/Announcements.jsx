import { useCallback, useState } from 'react';
import { getAnnouncements } from '../../api/announcements.api.js';
import { ANNOUNCEMENT_CATEGORY_VALUES } from '../../config/permissions.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import AnnouncementBadge from '../../components/public/AnnouncementBadge.jsx';
import { formatDate } from '../../utils/formatTime.js';

const FILTER_OPTIONS = ['ALL', ...ANNOUNCEMENT_CATEGORY_VALUES];

const Announcements = () => {
  useDocumentTitle('Announcements');

  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('ALL');
  const limit = 5;

  const fetcher = useCallback(
    ({ signal }) =>
      getAnnouncements(
        {
          page,
          limit,
          category: category === 'ALL' ? undefined : category,
        },
        { signal }
      ),
    [page, limit, category]
  );

  const { data, loading, error, refetch } = useFetch(fetcher, [page, category]);

  const items = data?.data || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const handleCategoryChange = (nextCategory) => {
    setCategory(nextCategory);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        description="Community notices, updates, and upcoming programs."
        actions={
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            {FILTER_OPTIONS.map((cat) => {
              const active = category === cat;
              return (
                <Button
                  key={cat}
                  variant={active ? 'primary' : 'outline'}
                  size="sm"
                  aria-pressed={active}
                  onClick={() => handleCategoryChange(cat)}
                  className="rounded-full"
                >
                  {cat === 'ALL' ? 'All' : cat}
                </Button>
              );
            })}
          </div>
        }
      />

      {loading ? (
        <Card>
          <Spinner label="Loading announcements..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No announcements found"
          description={
            category === 'ALL'
              ? 'There are no announcements right now.'
              : `No announcements found in ${category}.`
          }
        />
      ) : (
        <div className="space-y-4">
          <ul className="space-y-4">
            {items.map((item) => (
              <li key={item._id}>
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <AnnouncementBadge category={item.category} />
                      {item.isPinned && <Badge variant="primary">Pinned</Badge>}
                      {item.eventDate && (
                        <Badge variant="neutral">
                          Event: {formatDate(item.eventDate)}
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-ink-muted">
                      {formatDate(item.createdAt)}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-ink">{item.title}</h2>
                  <p className="text-sm text-ink-muted leading-relaxed whitespace-pre-line">
                    {item.content}
                  </p>

                  <p className="text-xs text-ink-muted pt-2 border-t border-border">
                    Posted by{' '}
                    <span className="font-medium text-ink">
                      {item.author?.name || 'Masjid Admin'}
                    </span>
                  </p>
                </Card>
              </li>
            ))}
          </ul>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
};

export default Announcements;
