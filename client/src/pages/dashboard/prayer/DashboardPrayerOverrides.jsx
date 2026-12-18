import { useCallback, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { DAILY_PRAYER_ORDER } from '../../../config/permissions.js';
import {
  createOverride,
  deleteOverride,
  listOverrides,
} from '../../../api/overrides.api.js';
import useDocumentTitle from '../../../hooks/useDocumentTitle.js';
import useFetch from '../../../hooks/useFetch.js';
import { getPrayerLabel } from '../../../utils/prayerLabels.js';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import Card from '../../../components/ui/Card.jsx';
import ConfirmModal from '../../../components/ui/ConfirmModal.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import ErrorMessage from '../../../components/ui/ErrorMessage.jsx';
import Input from '../../../components/ui/Input.jsx';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import Pagination from '../../../components/ui/Pagination.jsx';
import Select from '../../../components/ui/Select.jsx';
import Spinner from '../../../components/ui/Spinner.jsx';
import Toast from '../../../components/ui/Toast.jsx';
import PrayerManagementNav from '../../../components/dashboard/PrayerManagementNav.jsx';

const DashboardPrayerOverrides = () => {
  useDocumentTitle('Prayer Date Overrides');

  const [page, setPage] = useState(1);
  const [upcomingOnly, setUpcomingOnly] = useState(true);
  const [form, setForm] = useState({
    prayer: 'FAJR',
    dateFrom: '',
    dateTo: '',
    azaanTime: '',
    jamaatTime: '',
    reason: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const fetcher = useCallback(
    ({ signal }) =>
      listOverrides({
        page,
        limit: 10,
        upcoming: upcomingOnly ? 'true' : 'false',
        signal,
      }),
    [page, upcomingOnly]
  );

  const { data, loading, error, refetch } = useFetch(fetcher, [page, upcomingOnly]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFieldErrors({});
    setSubmitting(true);
    try {
      const payload = {
        prayer: form.prayer,
        dateFrom: form.dateFrom,
        dateTo: form.dateTo,
        ...(form.azaanTime ? { azaanTime: form.azaanTime } : {}),
        ...(form.jamaatTime ? { jamaatTime: form.jamaatTime } : {}),
        reason: form.reason.trim(),
      };
      const res = await createOverride(payload);
      setForm((prev) => ({ ...prev, azaanTime: '', jamaatTime: '', reason: '' }));
      refetch();
      setToast({
        tone: 'success',
        message:
          res.warnings?.length > 0
            ? `Override saved with warning: ${res.warnings[0].message}`
            : 'Date override created successfully.',
      });
    } catch (err) {
      if (Array.isArray(err?.errors)) {
        const nextErrs = {};
        for (const item of err.errors) {
          if (item?.field) nextErrs[item.field] = item.message;
        }
        setFieldErrors(nextErrs);
      }
      setToast({
        tone: 'error',
        message: err?.message || 'Failed to create date override.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteOverride(deleteTarget._id);
      setDeleteTarget(null);
      refetch();
      setToast({ tone: 'success', message: 'Override deleted.' });
    } catch (err) {
      setToast({ tone: 'error', message: err?.message || 'Could not delete override.' });
    } finally {
      setDeleting(false);
    }
  };

  const items = data?.data || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Date-Range Overrides"
        description="Schedule temporary Azaan or Jamaat changes (up to 60 days) that supersede calculated and manual timings."
      />
      <PrayerManagementNav />

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-5">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <h2 className="font-display text-lg font-bold text-ink">
              Add Date Override
            </h2>

            <div>
              <label htmlFor="ov-prayer" className="block text-xs font-semibold text-ink mb-1">
                Prayer
              </label>
              <Select
                id="ov-prayer"
                value={form.prayer}
                onChange={(e) => setForm((p) => ({ ...p, prayer: e.target.value }))}
              >
                {DAILY_PRAYER_ORDER.map((p) => (
                  <option key={p} value={p}>
                    {getPrayerLabel(p).label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ov-from" className="block text-xs font-semibold text-ink mb-1">
                  From Date *
                </label>
                <Input
                  id="ov-from"
                  type="date"
                  value={form.dateFrom}
                  invalid={Boolean(fieldErrors.dateFrom)}
                  onChange={(e) => setForm((p) => ({ ...p, dateFrom: e.target.value }))}
                />
                {fieldErrors.dateFrom && (
                  <p role="alert" className="text-xs text-danger-700 mt-1">
                    {fieldErrors.dateFrom}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="ov-to" className="block text-xs font-semibold text-ink mb-1">
                  To Date *
                </label>
                <Input
                  id="ov-to"
                  type="date"
                  value={form.dateTo}
                  invalid={Boolean(fieldErrors.dateTo)}
                  onChange={(e) => setForm((p) => ({ ...p, dateTo: e.target.value }))}
                />
                {fieldErrors.dateTo && (
                  <p role="alert" className="text-xs text-danger-700 mt-1">
                    {fieldErrors.dateTo}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ov-azaan" className="block text-xs font-semibold text-ink mb-1">
                  Azaan (optional)
                </label>
                <Input
                  id="ov-azaan"
                  type="time"
                  step={60}
                  value={form.azaanTime}
                  invalid={Boolean(fieldErrors.azaanTime)}
                  onChange={(e) => setForm((p) => ({ ...p, azaanTime: e.target.value }))}
                />
                {fieldErrors.azaanTime && (
                  <p role="alert" className="text-xs text-danger-700 mt-1">
                    {fieldErrors.azaanTime}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="ov-jamaat" className="block text-xs font-semibold text-ink mb-1">
                  Jamaat (optional)
                </label>
                <Input
                  id="ov-jamaat"
                  type="time"
                  step={60}
                  value={form.jamaatTime}
                  invalid={Boolean(fieldErrors.jamaatTime)}
                  onChange={(e) => setForm((p) => ({ ...p, jamaatTime: e.target.value }))}
                />
                {fieldErrors.jamaatTime && (
                  <p role="alert" className="text-xs text-danger-700 mt-1">
                    {fieldErrors.jamaatTime}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="ov-reason" className="block text-xs font-semibold text-ink mb-1">
                Reason * (max 120 chars)
              </label>
              <Input
                id="ov-reason"
                value={form.reason}
                maxLength={120}
                placeholder="e.g. Ramadan early Fajr jamaat"
                invalid={Boolean(fieldErrors.reason)}
                onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
              />
              {fieldErrors.reason && (
                <p role="alert" className="text-xs text-danger-700 mt-1">
                  {fieldErrors.reason}
                </p>
              )}
            </div>

            <Button type="submit" loading={submitting} className="w-full">
              Create Override
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ink">
              Configured Overrides ({pagination.total})
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={upcomingOnly}
                onChange={(e) => {
                  setUpcomingOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-border-strong text-primary-700"
              />
              Upcoming &amp; active only
            </label>
          </div>

          {loading ? (
            <Card>
              <Spinner label="Loading overrides..." />
            </Card>
          ) : error ? (
            <ErrorMessage error={error} onRetry={refetch} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No prayer overrides"
              description="No overrides match your filter."
            />
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <Card key={item._id} padding="sm" className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="primary">{getPrayerLabel(item.prayer).label}</Badge>
                      <span className="text-xs font-semibold tabular-nums text-ink">
                        {item.dateFrom} → {item.dateTo}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-ink tabular-nums">
                      {item.azaanTime ? `Azaan ${item.azaanTime}` : ''}
                      {item.azaanTime && item.jamaatTime ? ' • ' : ''}
                      {item.jamaatTime ? `Jamaat ${item.jamaatTime}` : ''}
                    </p>
                    <p className="text-xs text-ink-muted">{item.reason}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={`Delete override for ${item.prayer} from ${item.dateFrom}`}
                    onClick={() => setDeleteTarget(item)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger-700" aria-hidden="true" />
                    Delete
                  </Button>
                </Card>
              ))}
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Override"
        message={
          deleteTarget
            ? `Delete the ${getPrayerLabel(deleteTarget.prayer).label} override (${deleteTarget.dateFrom} to ${deleteTarget.dateTo})?`
            : ''
        }
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default DashboardPrayerOverrides;
