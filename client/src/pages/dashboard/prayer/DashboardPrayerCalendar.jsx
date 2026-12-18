import { useCallback, useState } from 'react';
import { CalendarCheck2, Trash2 } from 'lucide-react';
import {
  deleteConfirmation,
  getConfirmations,
  putConfirmation,
} from '../../../api/calendar.api.js';
import useDocumentTitle from '../../../hooks/useDocumentTitle.js';
import useFetch from '../../../hooks/useFetch.js';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import Card from '../../../components/ui/Card.jsx';
import ConfirmModal from '../../../components/ui/ConfirmModal.jsx';
import ErrorMessage from '../../../components/ui/ErrorMessage.jsx';
import Input from '../../../components/ui/Input.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import Spinner from '../../../components/ui/Spinner.jsx';
import Toast from '../../../components/ui/Toast.jsx';
import PrayerManagementNav from '../../../components/dashboard/PrayerManagementNav.jsx';

const KEY_MONTHS = new Set([9, 10, 12]); // Ramadan, Shawwal, Dhul Hijjah

const DashboardPrayerCalendar = () => {
  useDocumentTitle('Moon Sighting Confirmations');

  const fetcher = useCallback(({ signal }) => getConfirmations({ signal }), []);
  const { data, loading, error, refetch } = useFetch(fetcher, []);

  const [editingMonth, setEditingMonth] = useState(null);
  const [form, setForm] = useState({
    startsOn: '',
    source: 'Local Ruet-e-Hilal committee',
    note: '',
  });
  const [saving, setSaving] = useState(false);
  const [clearTarget, setClearTarget] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [toast, setToast] = useState(null);

  const openModal = (monthItem) => {
    setEditingMonth(monthItem);
    setForm({
      startsOn: monthItem.confirmation?.startsOn || monthItem.expectedStart,
      source: monthItem.confirmation?.source || 'Local Ruet-e-Hilal committee',
      note: monthItem.confirmation?.note || '',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editingMonth) return;
    setSaving(true);
    try {
      await putConfirmation(editingMonth.hijriYear, editingMonth.hijriMonth, {
        startsOn: form.startsOn,
        source: form.source.trim(),
        note: form.note.trim(),
      });
      setEditingMonth(null);
      refetch();
      setToast({
        tone: 'success',
        message: `Confirmed start date for ${editingMonth.monthName.en} ${editingMonth.hijriYear} AH.`,
      });
    } catch (err) {
      setToast({
        tone: 'error',
        message: err?.message || 'Failed to save month confirmation.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (!clearTarget) return;
    setClearing(true);
    try {
      await deleteConfirmation(clearTarget.hijriYear, clearTarget.hijriMonth);
      setClearTarget(null);
      refetch();
      setToast({
        tone: 'success',
        message: `Cleared confirmation for ${clearTarget.monthName.en} ${clearTarget.hijriYear} AH.`,
      });
    } catch (err) {
      setToast({
        tone: 'error',
        message: err?.message || 'Could not clear confirmation.',
      });
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hijri Month-Start Confirmations"
        description="Confirm local moon-sighting month starts. Enter the FIRST DAY of the month (for Ramadan, the first roza date), not the sighting evening."
      />
      <PrayerManagementNav />

      {loading ? (
        <Card>
          <Spinner label="Loading lunar months..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : (
        <div className="space-y-3">
          {(data?.months || []).map((item) => {
            const isImportant = KEY_MONTHS.has(item.hijriMonth);
            return (
              <Card
                key={`${item.hijriYear}-${item.hijriMonth}`}
                padding="sm"
                className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                  isImportant ? 'border-primary-300 bg-primary-50/40' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-base text-ink">
                      {item.monthName.en} {item.hijriYear} AH
                    </span>
                    <span className="font-arabic text-base text-primary-800" lang="ar" dir="rtl">
                      {item.monthName.ar}
                    </span>
                    {isImportant && <Badge variant="accent">Key Month</Badge>}
                    <Badge variant={item.confirmed ? 'success' : 'warning'}>
                      {item.confirmed ? 'Confirmed' : 'Expected'}
                    </Badge>
                  </div>
                  <p className="text-xs text-ink-muted tabular-nums">
                    Expected start: <strong>{item.expectedStart}</strong>
                    {item.confirmed && item.confirmation && (
                      <>
                        {' '}
                        • Confirmed start:{' '}
                        <strong className="text-primary-900">
                          {item.confirmation.startsOn}
                        </strong>{' '}
                        ({item.confirmation.source})
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openModal(item)}
                  >
                    <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.confirmed ? 'Update' : 'Confirm Start'}
                  </Button>
                  {item.confirmed && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setClearTarget(item)}
                      aria-label={`Clear confirmation for ${item.monthName.en}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger-700" aria-hidden="true" />
                      Clear
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(editingMonth)}
        title={
          editingMonth
            ? `Confirm ${editingMonth.monthName.en} ${editingMonth.hijriYear} AH`
            : 'Confirm Month Start'
        }
        onClose={() => !saving && setEditingMonth(null)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <p className="text-xs text-ink-muted">
            Enter the date of the <strong>FIRST DAY</strong> of the month (for Ramadan, the
            first roza date), not the date of moon sighting. Must be within +/-3 days of{' '}
            <strong>{editingMonth?.expectedStart}</strong>.
          </p>

          <div>
            <label htmlFor="conf-date" className="block text-xs font-semibold text-ink mb-1">
              First Day of Month *
            </label>
            <Input
              id="conf-date"
              type="date"
              required
              value={form.startsOn}
              onChange={(e) => setForm((p) => ({ ...p, startsOn: e.target.value }))}
            />
          </div>

          <div>
            <label htmlFor="conf-source" className="block text-xs font-semibold text-ink mb-1">
              Confirmation Source *
            </label>
            <Input
              id="conf-source"
              required
              maxLength={120}
              value={form.source}
              onChange={(e) => setForm((p) => ({ ...p, source: e.target.value }))}
            />
          </div>

          <div>
            <label htmlFor="conf-note" className="block text-xs font-semibold text-ink mb-1">
              Note (optional)
            </label>
            <Input
              id="conf-note"
              maxLength={200}
              value={form.note}
              onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={() => setEditingMonth(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Confirmation
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(clearTarget)}
        title="Clear Month Confirmation"
        message={
          clearTarget
            ? `Revert ${clearTarget.monthName.en} ${clearTarget.hijriYear} AH back to Expected moon-sighting status?`
            : ''
        }
        confirmLabel="Clear Confirmation"
        variant="danger"
        loading={clearing}
        onCancel={() => !clearing && setClearTarget(null)}
        onConfirm={handleClear}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default DashboardPrayerCalendar;
