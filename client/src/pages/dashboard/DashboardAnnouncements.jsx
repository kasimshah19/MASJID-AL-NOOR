import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Pencil, Pin, PinOff, Plus, Search, Trash2 } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import useDebounce from '../../hooks/useDebounce.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_VALUES,
  PERMISSIONS,
} from '../../config/permissions.js';
import {
  list as listAnnouncements,
  remove as removeAnnouncement,
  update as updateAnnouncement,
} from '../../api/announcements.api.js';
import { formatDate } from '../../utils/formatDate.js';
import { getAnnouncementMeta } from '../../utils/announcementMeta.js';
import Can from '../../components/auth/Can.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Input from '../../components/ui/Input.jsx';
import Select from '../../components/ui/Select.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import ResponsiveTable from '../../components/ui/ResponsiveTable.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ConfirmModal from '../../components/ui/ConfirmModal.jsx';
import Toast from '../../components/ui/Toast.jsx';
import AnnouncementBadge from '../../components/public/AnnouncementBadge.jsx';

const DashboardAnnouncements = () => {
  useDocumentTitle('Manage Announcements');
  const { user, hasPermission } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput.trim(), 400);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [mineOnly, setMineOnly] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [mutatingId, setMutatingId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(location.state?.toast || null);

  // Clear one-time route state toast so browser refresh doesn't replay it
  useEffect(() => {
    if (location.state?.toast) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const effectiveSearch = debouncedSearch.length >= 2 ? debouncedSearch : undefined;

  const fetcher = useCallback(
    ({ signal }) =>
      listAnnouncements(
        {
          page,
          limit: 10,
          category: categoryFilter === 'ALL' ? undefined : categoryFilter,
          search: effectiveSearch,
          mine: mineOnly ? 'true' : undefined,
        },
        { signal }
      ),
    [page, categoryFilter, effectiveSearch, mineOnly]
  );

  const { data, loading, error, refetch } = useFetch(fetcher, [
    page,
    categoryFilter,
    effectiveSearch,
    mineOnly,
  ]);

  const items = data?.data || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const canEditAny = hasPermission(PERMISSIONS.ANNOUNCEMENT_EDIT_ANY);
  const canEditOwn = hasPermission(PERMISSIONS.ANNOUNCEMENT_EDIT_OWN);
  const canDeleteAny = hasPermission(PERMISSIONS.ANNOUNCEMENT_DELETE_ANY);

  const canEditRow = (row) =>
    canEditAny ||
    (canEditOwn && Boolean(row.author?._id) && String(row.author._id) === String(user?._id));

  const handleTogglePin = async (row) => {
    setMutatingId(row._id);
    try {
      await updateAnnouncement(row._id, { isPinned: !row.isPinned });
      setToast({
        tone: 'success',
        message: row.isPinned ? 'Announcement unpinned.' : 'Announcement pinned.',
      });
      refetch();
    } catch (err) {
      setToast({
        tone: 'error',
        message: err?.message || 'Failed to update pin status.',
      });
      if (err?.status === 404) {
        refetch();
      }
    } finally {
      setMutatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeAnnouncement(deleteTarget._id);
      setToast({ tone: 'success', message: 'Announcement deleted.' });
      setDeleteTarget(null);
      if (items.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        refetch();
      }
    } catch (err) {
      setToast({
        tone: 'error',
        message: err?.message || 'Failed to delete announcement.',
      });
      setDeleteTarget(null);
      if (err?.status === 404) {
        refetch();
      }
    } finally {
      setDeleting(false);
    }
  };

  const renderRowActions = (row) => {
    const editable = canEditRow(row);
    if (!editable && !canDeleteAny) {
      return <span className="text-xs text-ink-muted">Read only</span>;
    }

    return (
      <div className="flex flex-wrap items-center gap-2">
        {editable && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={mutatingId === row._id}
              onClick={() => handleTogglePin(row)}
              aria-label={row.isPinned ? `Unpin ${row.title}` : `Pin ${row.title}`}
            >
              {row.isPinned ? (
                <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Pin className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{row.isPinned ? 'Unpin' : 'Pin'}</span>
            </Button>

            <Button
              to={`/dashboard/announcements/${row._id}/edit`}
              variant="outline"
              size="sm"
              aria-label={`Edit ${row.title}`}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit</span>
            </Button>
          </>
        )}

        {canDeleteAny && (
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setDeleteTarget(row)}
            aria-label={`Delete ${row.title}`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Delete</span>
          </Button>
        )}
      </div>
    );
  };

  const columns = [
    {
      key: 'title',
      header: 'Title',
      render: (row) => (
        <div className="space-y-1 max-w-xs">
          <Link
            to={`/announcements/${row._id}`}
            className="font-semibold text-ink hover:text-primary-700 hover:underline line-clamp-2"
          >
            {row.title}
          </Link>
          {row.isPinned && <Badge variant="primary">Pinned</Badge>}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => <AnnouncementBadge category={row.category} />,
    },
    {
      key: 'author',
      header: 'Author',
      render: (row) => (
        <span className="text-sm text-ink-muted">
          {row.author?.name || 'Masjid Admin'}
        </span>
      ),
    },
    {
      key: 'eventDate',
      header: 'Event Date',
      className: 'whitespace-nowrap',
      render: (row) =>
        row.category === ANNOUNCEMENT_CATEGORIES.PROGRAM && row.eventDate
          ? formatDate(row.eventDate)
          : '—',
    },
    {
      key: 'createdAt',
      header: 'Posted',
      className: 'whitespace-nowrap',
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: renderRowActions,
    },
  ];

  const hasFilters = categoryFilter !== 'ALL' || Boolean(searchInput) || mineOnly;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Announcements"
        description="Create, pin, and update community notices and programs."
        actions={
          <Can permission={PERMISSIONS.ANNOUNCEMENT_CREATE}>
            <Button to="/dashboard/announcements/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              New announcement
            </Button>
          </Can>
        }
      />

      <Card padding="sm" className="grid gap-3 md:grid-cols-12 items-center">
        <div className="relative md:col-span-6">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Search title or content..."
            aria-label="Search announcements"
            className="pl-9"
          />
        </div>

        <div className="md:col-span-3">
          <Select
            value={categoryFilter}
            aria-label="Filter by category"
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All categories</option>
            {ANNOUNCEMENT_CATEGORY_VALUES.map((cat) => (
              <option key={cat} value={cat}>
                {getAnnouncementMeta(cat).label}
              </option>
            ))}
          </Select>
        </div>

        <div className="md:col-span-3 flex items-center justify-end">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer select-none min-h-[44px]">
            <input
              type="checkbox"
              checked={mineOnly}
              onChange={(e) => {
                setMineOnly(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-border-strong text-primary-700 focus:ring-primary-600"
            />
            <span>Mine only</span>
          </label>
        </div>
      </Card>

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
            hasFilters
              ? 'No announcements matched your current filters.'
              : 'Get started by publishing the first announcement.'
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchInput('');
                  setCategoryFilter('ALL');
                  setMineOnly(false);
                  setPage(1);
                }}
              >
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-4">
          <ResponsiveTable
            caption="Masjid announcements management table"
            columns={columns}
            data={items}
            renderMobileCard={(row) => (
              <Card padding="sm" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <AnnouncementBadge category={row.category} />
                    {row.isPinned && <Badge variant="primary">Pinned</Badge>}
                  </div>
                  <span className="text-xs text-ink-muted">
                    {formatDate(row.createdAt)}
                  </span>
                </div>

                <div>
                  <Link
                    to={`/announcements/${row._id}`}
                    className="font-bold text-ink hover:text-primary-700 hover:underline"
                  >
                    {row.title}
                  </Link>
                  <p className="text-xs text-ink-muted mt-1">
                    By {row.author?.name || 'Masjid Admin'}
                    {row.eventDate ? ` • Event: ${formatDate(row.eventDate)}` : ''}
                  </p>
                </div>

                <div className="pt-2 border-t border-border">
                  {renderRowActions(row)}
                </div>
              </Card>
            )}
          />

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete announcement"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? This cannot be undone.`
            : 'Delete this announcement? This cannot be undone.'
        }
        confirmLabel="Delete"
        confirmTone="danger"
        loading={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default DashboardAnnouncements;
