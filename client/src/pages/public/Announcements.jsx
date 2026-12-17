import { useCallback, useState } from 'react';
import { getAnnouncements } from '../../api/announcements.api.js';
import useFetch from '../../hooks/useFetch.js';
import Card from '../../components/ui/Card.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { formatDate } from '../../utils/formatTime.js';

const CATEGORIES = ['ALL', 'NOTICE', 'UPDATE', 'PROGRAM'];

const CATEGORY_STYLES = {
  NOTICE: 'bg-amber-100 text-amber-900',
  UPDATE: 'bg-sky-100 text-sky-900',
  PROGRAM: 'bg-emerald-100 text-emerald-900',
};

const Announcements = () => {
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">Announcements</h1>
          <p className="text-sm text-slate-600">
            Community notices, updates, and upcoming programs.
          </p>
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => handleCategoryChange(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat === 'ALL' ? 'All' : cat}
              </button>
            );
          })}
        </div>
      </div>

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
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          CATEGORY_STYLES[item.category] || 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {item.category}
                      </span>
                      {item.isPinned && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          Pinned
                        </span>
                      )}
                      {item.eventDate && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          Event: {formatDate(item.eventDate)}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500">
                      {formatDate(item.createdAt)}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">{item.title}</h2>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {item.content}
                  </p>

                  <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                    Posted by <span className="font-medium text-slate-700">{item.author?.name || 'Masjid Admin'}</span>
                  </p>
                </Card>
              </li>
            ))}
          </ul>

          {/* Pagination */}
          <div className="flex items-center justify-between gap-4 pt-2">
            <p className="text-xs text-slate-600">
              Page {pagination.page} of {Math.max(pagination.totalPages, 1)} ({pagination.total}{' '}
              total)
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Announcements;
