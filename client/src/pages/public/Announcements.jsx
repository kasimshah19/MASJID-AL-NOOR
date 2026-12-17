import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Calendar, Pin, Search } from 'lucide-react';
import { list as listAnnouncements } from '../../api/announcements.api.js';
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_VALUES,
} from '../../config/permissions.js';
import useFetch from '../../hooks/useFetch.js';
import useSeo from '../../hooks/useSeo.js';
import { formatDate } from '../../utils/formatDate.js';
import { getAnnouncementMeta, isUpcoming } from '../../utils/announcementMeta.js';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import AnnouncementBadge from '../../components/public/AnnouncementBadge.jsx';
import PageBanner from '../../components/public/PageBanner.jsx';

const FILTER_OPTIONS = ['ALL', ...ANNOUNCEMENT_CATEGORY_VALUES];
const EXCERPT_LIMIT = 200;

const buildExcerpt = (text = '') => {
  if (text.length <= EXCERPT_LIMIT) return text;
  return `${text.slice(0, EXCERPT_LIMIT).trimEnd()}...`;
};

const Announcements = () => {
  useSeo({
    title: 'Announcements',
    description: 'Community notices, updates, and upcoming masjid programs.',
  });

  const [searchParams, setSearchParams] = useSearchParams();

  const rawCategory = searchParams.get('category') || 'ALL';
  const category = ANNOUNCEMENT_CATEGORY_VALUES.includes(rawCategory)
    ? rawCategory
    : 'ALL';
  const searchQuery = searchParams.get('search') || '';
  const upcomingOnly = searchParams.get('upcoming') === 'true';
  const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [searchInput, setSearchInput] = useState(searchQuery);
  const [syncedUrlSearch, setSyncedUrlSearch] = useState(searchQuery);
  const searchParamsRef = useRef(searchParams);

  if (searchQuery !== syncedUrlSearch) {
    setSyncedUrlSearch(searchQuery);
    setSearchInput(searchQuery);
  }

  useEffect(() => {
    searchParamsRef.current = searchParams;
  }, [searchParams]);

  // Debounce typed search input into URL query string (400ms)
  useEffect(() => {
    const validTerm = searchInput.trim().length >= 2 ? searchInput.trim() : '';
    if (validTerm === searchQuery) return undefined;

    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParamsRef.current);
      if (validTerm) {
        next.set('search', validTerm);
      } else {
        next.delete('search');
      }
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput, searchQuery, setSearchParams]);

  const updateParams = (updates) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, val] of Object.entries(updates)) {
      if (val === undefined || val === null || val === '' || val === false || val === 'ALL') {
        next.delete(key);
      } else {
        next.set(key, String(val));
      }
    }
    setSearchParams(next);
  };

  const apiSearchTerm = searchQuery.length >= 2 ? searchQuery : undefined;

  const fetcher = useCallback(
    ({ signal }) =>
      listAnnouncements(
        {
          page,
          limit: 6,
          category: category === 'ALL' ? undefined : category,
          search: apiSearchTerm,
          upcoming: upcomingOnly ? 'true' : undefined,
          sort: upcomingOnly ? 'eventDate' : 'latest',
        },
        { signal }
      ),
    [page, category, apiSearchTerm, upcomingOnly]
  );

  const { data, loading, error, refetch } = useFetch(fetcher, [
    page,
    category,
    apiSearchTerm,
    upcomingOnly,
  ]);

  const items = data?.data || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };
  const hasActiveFilters =
    category !== 'ALL' || Boolean(searchQuery) || upcomingOnly;

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  return (
    <div>
      <PageBanner
        eyebrow="Noticeboard"
        title="Announcements"
        arabicTitle="الإعلانات"
        description="Community notices, updates, and upcoming masjid programs."
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
        {/* Filter & Search Bar */}
      <Card padding="sm" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search announcements (min 2 chars)..."
              aria-label="Search announcements"
              className="pl-9"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer select-none min-h-[44px] px-2">
            <input
              type="checkbox"
              checked={upcomingOnly}
              onChange={(e) =>
                updateParams({
                  upcoming: e.target.checked ? 'true' : false,
                  category: e.target.checked ? 'ALL' : category,
                  page: 1,
                })
              }
              className="h-4 w-4 rounded border-border-strong text-primary-700 focus:ring-primary-600"
            />
            <span>Upcoming programs only</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Filter by category"
          >
            {FILTER_OPTIONS.map((cat) => {
              const active = category === cat;
              const label =
                cat === 'ALL' ? 'All' : getAnnouncementMeta(cat).label;
              return (
                <Button
                  key={cat}
                  variant={active ? 'primary' : 'outline'}
                  size="sm"
                  aria-pressed={active}
                  onClick={() =>
                    updateParams({
                      category: cat,
                      upcoming:
                        cat !== ANNOUNCEMENT_CATEGORIES.PROGRAM && cat !== 'ALL'
                          ? false
                          : upcomingOnly,
                      page: 1,
                    })
                  }
                  className="rounded-full"
                >
                  {label}
                </Button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      {loading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((idx) => (
            <Card key={idx}>
              <Skeleton lines={4} />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No announcements found"
          description={
            hasActiveFilters
              ? 'No announcements matched your current filters.'
              : 'There are no announcements posted yet.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-4">
          <ul className="space-y-4">
            {items.map((item) => {
              const upcoming = isUpcoming(item.eventDate);
              return (
                <li key={item._id}>
                  <Link
                    to={`/announcements/${item._id}`}
                    className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
                  >
                    <Card
                      className={`space-y-3 transition-colors hover:border-primary-300 ${
                        item.isPinned
                          ? 'border-accent-300 bg-accent-50/40'
                          : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <AnnouncementBadge category={item.category} />
                          {item.isPinned && (
                            <Badge variant="primary">
                              <Pin className="h-3 w-3" aria-hidden="true" />
                              Pinned
                            </Badge>
                          )}
                          {item.category === ANNOUNCEMENT_CATEGORIES.PROGRAM &&
                            item.eventDate && (
                              <Badge variant={upcoming ? 'success' : 'neutral'}>
                                <Calendar className="h-3 w-3" aria-hidden="true" />
                                {upcoming ? 'Upcoming' : 'Past'}:{' '}
                                {formatDate(item.eventDate)}
                              </Badge>
                            )}
                        </div>
                        <span className="text-xs text-ink-muted">
                          {formatDate(item.createdAt)}
                        </span>
                      </div>

                      <h2 className="text-lg font-bold text-ink">{item.title}</h2>
                      {/* Rendered strictly as plain text — never HTML */}
                      <p className="text-sm text-ink-muted leading-relaxed whitespace-pre-wrap">
                        {buildExcerpt(item.content)}
                      </p>

                      <div className="flex items-center justify-between gap-2 text-xs text-ink-muted pt-2 border-t border-border">
                        <span>
                          Posted by{' '}
                          <span className="font-medium text-ink">
                            {item.author?.name || 'Masjid Admin'}
                          </span>
                        </span>
                        <span className="font-semibold text-primary-700">
                          Read more →
                        </span>
                      </div>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={(nextPage) => updateParams({ page: nextPage })}
          />
        </div>
      )}
      </div>
    </div>
  );
};

export default Announcements;
