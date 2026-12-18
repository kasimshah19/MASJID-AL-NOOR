import { useCallback, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  SPECIAL_TIMING_STATUSES,
  SPECIAL_TIMING_TYPES,
} from '../../../config/permissions.js';
import {
  deleteSpecialTiming,
  getAdminSpecialTimings,
  putSpecialTiming,
} from '../../../api/specialTimings.api.js';
import useDocumentTitle from '../../../hooks/useDocumentTitle.js';
import useFetch from '../../../hooks/useFetch.js';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import Card from '../../../components/ui/Card.jsx';
import ConfirmModal from '../../../components/ui/ConfirmModal.jsx';
import ErrorMessage from '../../../components/ui/ErrorMessage.jsx';
import Input from '../../../components/ui/Input.jsx';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import Select from '../../../components/ui/Select.jsx';
import Spinner from '../../../components/ui/Spinner.jsx';
import Toast from '../../../components/ui/Toast.jsx';
import PrayerManagementNav from '../../../components/dashboard/PrayerManagementNav.jsx';

const EID_META = [
  { type: SPECIAL_TIMING_TYPES.EID_FITR, title: 'Eid ul-Fitr (1 Shawwal)' },
  { type: SPECIAL_TIMING_TYPES.EID_ADHA, title: 'Eid ul-Adha (10 Dhul Hijjah)' },
];

const EidFormCard = ({ type, title, existing, dateInfo, onSaved, onDeleteRequest, onError }) => {
  const [status, setStatus] = useState(existing?.status || SPECIAL_TIMING_STATUSES.DRAFT);
  const [sessions, setSessions] = useState(
    existing?.sessions?.length
      ? existing.sessions
      : [{ label: '1st Eid Jamaat', time: '07:45', venue: 'Main Prayer Hall', note: '' }]
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaved(type, { status, sessions });
    } catch (err) {
      onError(err?.message || 'Could not save Eid timing.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
          {dateInfo && (
            <div className="flex items-center gap-2 mt-1 text-xs">
              <span className="text-ink-muted tabular-nums">Date: {dateInfo.date}</span>
              <Badge variant={dateInfo.dateStatus === 'CONFIRMED' ? 'success' : 'warning'}>
                {dateInfo.dateStatus === 'CONFIRMED' ? 'Confirmed' : 'Expected'}
              </Badge>
            </div>
          )}
        </div>
        {existing && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onDeleteRequest(type)}
            aria-label={`Delete ${title}`}
          >
            <Trash2 className="h-4 w-4 text-danger-700" aria-hidden="true" />
          </Button>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-3">
        <div>
          <label htmlFor={`status-${type}`} className="block text-xs font-semibold text-ink mb-1">
            Visibility Status
          </label>
          <Select
            id={`status-${type}`}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value={SPECIAL_TIMING_STATUSES.DRAFT}>Draft (Admin/Imam only)</option>
            <option value={SPECIAL_TIMING_STATUSES.PUBLISHED}>Published (Visible publicly)</option>
          </Select>
        </div>

        <div className="space-y-2.5">
          {sessions.map((s, idx) => (
            <div key={idx} className="rounded-xl border border-border p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Input
                  aria-label="Session label"
                  value={s.label}
                  maxLength={60}
                  required
                  onChange={(e) =>
                    setSessions((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row))
                    )
                  }
                />
                {sessions.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSessions((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove session"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger-700" aria-hidden="true" />
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="time"
                  step={60}
                  aria-label="Prayer time"
                  value={s.time}
                  required
                  onChange={(e) =>
                    setSessions((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, time: e.target.value } : row))
                    )
                  }
                />
                <Input
                  aria-label="Venue"
                  placeholder="Venue"
                  maxLength={100}
                  value={s.venue || ''}
                  onChange={(e) =>
                    setSessions((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, venue: e.target.value } : row))
                    )
                  }
                />
              </div>
            </div>
          ))}
        </div>

        {sessions.length < 4 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setSessions((prev) => [
                ...prev,
                { label: `Jamaat ${prev.length + 1}`, time: '08:30', venue: '', note: '' },
              ])
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Session
          </Button>
        )}

        <Button type="submit" loading={saving} className="w-full">
          Save {title.split(' ')[0]} {title.split(' ')[1]}
        </Button>
      </form>
    </Card>
  );
};

const DashboardSpecialTimings = () => {
  useDocumentTitle('Eid Special Timings');

  const fetcher = useCallback(({ signal }) => getAdminSpecialTimings({ signal }), []);
  const { data, loading, error, refetch } = useFetch(fetcher, []);
  const [selectedYear, setSelectedYear] = useState(null);
  const [deleteType, setDeleteType] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const hijriYear = selectedYear || data?.currentHijriYear || 1448;
  const yearOptions = data?.currentHijriYear
    ? [data.currentHijriYear, data.currentHijriYear + 1]
    : [1448, 1449];

  const handleSave = async (type, payload) => {
    await putSpecialTiming(type, hijriYear, payload);
    refetch();
    setToast({ tone: 'success', message: 'Eid timing saved.' });
  };

  const handleConfirmDelete = async () => {
    if (!deleteType) return;
    setDeleting(true);
    try {
      await deleteSpecialTiming(deleteType, hijriYear);
      setDeleteType(null);
      refetch();
      setToast({ tone: 'success', message: 'Eid timing deleted.' });
    } catch (err) {
      setToast({ tone: 'error', message: err?.message || 'Delete failed.' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Eid Special Timings"
        description="Eid prayers have no azaan or iqamah. Prayer time must fall after the forbidden sunrise window and before Dhuhr."
      />
      <PrayerManagementNav />

      {loading ? (
        <Card>
          <Spinner label="Loading Eid timings..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : (
        <>
          <div className="flex items-center gap-3">
            <label htmlFor="eid-year" className="text-sm font-semibold text-ink">
              Hijri Year:
            </label>
            <Select
              id="eid-year"
              value={String(hijriYear)}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="w-36"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y} AH
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {EID_META.map((meta) => {
              const existing = (data?.items || []).find(
                (i) => i.type === meta.type && i.hijriYear === hijriYear
              );
              const dateInfo = data?.expectedDates?.[hijriYear]?.[meta.type];

              return (
                <EidFormCard
                  key={`${meta.type}-${hijriYear}-${existing?.updatedAt || 'new'}`}
                  type={meta.type}
                  title={meta.title}
                  existing={existing}
                  dateInfo={dateInfo}
                  onSaved={handleSave}
                  onDeleteRequest={setDeleteType}
                  onError={(msg) => setToast({ tone: 'error', message: msg })}
                />
              );
            })}
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteType)}
        title="Delete Eid Timing"
        message={`Delete the ${deleteType} timing record for ${hijriYear} AH?`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onCancel={() => !deleting && setDeleteType(null)}
        onConfirm={handleConfirmDelete}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default DashboardSpecialTimings;
