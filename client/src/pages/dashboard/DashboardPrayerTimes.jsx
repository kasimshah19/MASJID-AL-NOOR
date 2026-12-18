import { useCallback, useEffect, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PRAYER_MODES, PRAYER_NAMES, PRAYERS, TIME_24H_REGEX } from '../../config/permissions.js';
import {
  getPrayerTimes,
  updateAllPrayers,
  updateOnePrayer,
} from '../../api/prayerTimes.api.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { getPrayerLabel } from '../../utils/prayerLabels.js';
import { formatRelativeTime, formatTime12h } from '../../utils/formatTime.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import ConfirmModal from '../../components/ui/ConfirmModal.jsx';
import Toast from '../../components/ui/Toast.jsx';
import PrayerScheduleTable from '../../components/public/PrayerScheduleTable.jsx';
import PrayerManagementNav from '../../components/dashboard/PrayerManagementNav.jsx';

const toMinutes = (hhmm) => {
  if (!TIME_24H_REGEX.test(hhmm || '')) return -1;
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

const prayerRowSchema = z
  .object({
    name: z.enum(PRAYER_NAMES),
    azaanTime: z.string().regex(TIME_24H_REGEX, 'Use HH:mm format'),
    jamaatTime: z.string().regex(TIME_24H_REGEX, 'Use HH:mm format'),
    khutbahTime: z
      .string()
      .refine((v) => !v || TIME_24H_REGEX.test(v), 'Use HH:mm format')
      .optional()
      .nullable(),
  })
  .superRefine((row, ctx) => {
    const aMin = toMinutes(row.azaanTime);
    const jMin = toMinutes(row.jamaatTime);
    if (jMin < aMin) {
      ctx.addIssue({
        code: 'custom',
        path: ['jamaatTime'],
        message: 'Jamaat time must be at or after the azaan time',
      });
    }
    if (row.khutbahTime) {
      const kMin = toMinutes(row.khutbahTime);
      if (kMin < aMin) {
        ctx.addIssue({
          code: 'custom',
          path: ['khutbahTime'],
          message: 'Khutbah time must be at or after azaan',
        });
      }
      if (jMin < kMin) {
        ctx.addIssue({
          code: 'custom',
          path: ['jamaatTime'],
          message: 'Jamaat time must be at or after khutbah',
        });
      }
    }
  });

const prayerFormSchema = z.object({
  prayers: z.array(prayerRowSchema).length(PRAYER_NAMES.length),
});

const toFormValues = (prayers = []) => ({
  prayers: prayers.map((p) => ({
    name: p.name,
    azaanTime: p.azaanTime,
    jamaatTime: p.jamaatTime,
    khutbahTime: p.name === PRAYERS.JUMMAH ? p.khutbahTime || '' : '',
  })),
});

const DashboardPrayerTimes = () => {
  useDocumentTitle('Manage Prayer Times');

  const fetcher = useCallback(({ signal }) => getPrayerTimes({ signal }), []);
  const { data, loading, error, refetch } = useFetch(fetcher, []);
  const [savedMeta, setSavedMeta] = useState(null);
  const [serverWarnings, setServerWarnings] = useState([]);
  const [toast, setToast] = useState(null);

  const isAutoMode = data?.mode === PRAYER_MODES.AUTO;

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, dirtyFields, isDirty, isValid, isSubmitting },
  } = useForm({
    resolver: zodResolver(prayerFormSchema),
    mode: 'onChange',
    defaultValues: { prayers: [] },
  });

  const { fields } = useFieldArray({ control, name: 'prayers' });
  const watchedPrayers = useWatch({ control, name: 'prayers', defaultValue: [] });

  useEffect(() => {
    if (data?.prayers?.length) {
      reset(toFormValues(data.prayers));
    }
  }, [data, reset]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname
  );

  const onSubmit = async (values) => {
    setServerWarnings([]);
    try {
      if (isAutoMode) {
        const jummah = values.prayers.find((p) => p.name === PRAYERS.JUMMAH);
        if (!jummah) return;
        const res = await updateOnePrayer(PRAYERS.JUMMAH, {
          azaanTime: jummah.azaanTime,
          jamaatTime: jummah.jamaatTime,
          khutbahTime: jummah.khutbahTime || null,
        });
        if (Array.isArray(res?.warnings)) {
          setServerWarnings(res.warnings);
        }
        refetch();
        setToast({
          tone: 'success',
          message: "Jumu'ah timing updated successfully.",
        });
        return;
      }

      const payloadPrayers = values.prayers.map((p) =>
        p.name === PRAYERS.JUMMAH
          ? {
              name: p.name,
              azaanTime: p.azaanTime,
              jamaatTime: p.jamaatTime,
              ...(p.khutbahTime ? { khutbahTime: p.khutbahTime } : { khutbahTime: null }),
            }
          : {
              name: p.name,
              azaanTime: p.azaanTime,
              jamaatTime: p.jamaatTime,
            }
      );

      const updated = await updateAllPrayers({ prayers: payloadPrayers });
      reset(toFormValues(updated.prayers));
      setSavedMeta({
        lastUpdatedAt: updated.lastUpdatedAt,
        lastUpdatedBy: updated.lastUpdatedBy,
      });
      if (Array.isArray(updated?.warnings)) {
        setServerWarnings(updated.warnings);
      }
      setToast({
        tone: 'success',
        message: 'Prayer timings saved successfully.',
      });
    } catch (err) {
      if (Array.isArray(err?.errors)) {
        for (const item of err.errors) {
          if (item?.field) {
            setError(item.field, { type: 'server', message: item.message });
          }
        }
      }

      if (err?.status === 403) {
        setToast({
          tone: 'error',
          message: 'You do not have permission to update prayer times',
        });
        return;
      }

      setToast({
        tone: 'error',
        message: err?.message || 'Failed to save prayer timings.',
      });
    }
  };

  const handleReset = () => {
    if (data?.prayers?.length) {
      reset(toFormValues(data.prayers));
    }
  };

  const activeUpdatedAt = savedMeta?.lastUpdatedAt ?? data?.lastUpdatedAt;
  const activeUpdatedBy = savedMeta?.lastUpdatedBy ?? data?.lastUpdatedBy;
  const lastUpdatedLine = activeUpdatedAt
    ? `Last updated${activeUpdatedBy ? ` by ${activeUpdatedBy}` : ''} ${formatRelativeTime(
        activeUpdatedAt
      )}`
    : 'Edit daily Azaan and Jamaat timings.';

  const previewPrayers = (data?.prayers || []).map((orig, idx) => ({
    ...orig,
    azaanTime: watchedPrayers?.[idx]?.azaanTime || orig.azaanTime,
    jamaatTime: watchedPrayers?.[idx]?.jamaatTime || orig.jamaatTime,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="Manage Prayer Times" description={lastUpdatedLine} />
      <PrayerManagementNav />

      {isAutoMode && (
        <div
          role="status"
          className="rounded-2xl border border-info-200 bg-info-50 px-4 py-3 text-sm text-info-900"
        >
          <strong>Automatic mode is on.</strong> The five daily prayers are managed via{' '}
          <strong>Settings &amp; Mode</strong> rules and <strong>Date Overrides</strong>.
          Jumu&apos;ah remains editable below.
        </div>
      )}

      {serverWarnings.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-900 space-y-1"
        >
          <p className="font-semibold">Non-blocking warnings:</p>
          <ul className="list-disc pl-5 text-xs space-y-0.5">
            {serverWarnings.map((w, idx) => (
              <li key={idx}>{w.message}</li>
            ))}
          </ul>
        </div>
      )}

      {loading ? (
        <Card>
          <Spinner label="Loading prayer timings..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Edit Form */}
          <Card className="lg:col-span-7 space-y-5">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="space-y-4">
                {fields.map((field, index) => {
                  const isJummah = field.name === PRAYERS.JUMMAH;
                  const rowLocked = isAutoMode && !isJummah;
                  const info = getPrayerLabel(field.name);
                  const rowDirty = Boolean(
                    dirtyFields?.prayers?.[index]?.azaanTime ||
                      dirtyFields?.prayers?.[index]?.jamaatTime ||
                      dirtyFields?.prayers?.[index]?.khutbahTime
                  );
                  const azaanErr = errors?.prayers?.[index]?.azaanTime?.message;
                  const jamaatErr = errors?.prayers?.[index]?.jamaatTime?.message;
                  const khutbahErr = errors?.prayers?.[index]?.khutbahTime?.message;
                  const azaanId = `prayer-${field.name}-azaan`;
                  const jamaatId = `prayer-${field.name}-jamaat`;
                  const khutbahId = `prayer-${field.name}-khutbah`;
                  const azaanErrId = `${azaanId}-error`;
                  const jamaatErrId = `${jamaatId}-error`;
                  const currentAzaan = watchedPrayers?.[index]?.azaanTime;
                  const currentJamaat = watchedPrayers?.[index]?.jamaatTime;
                  const currentKhutbah = watchedPrayers?.[index]?.khutbahTime;

                  return (
                    <div
                      key={field.id}
                      className={`rounded-xl border p-4 space-y-3 ${
                        rowLocked
                          ? 'border-border bg-surface-muted/60 opacity-75'
                          : rowDirty
                            ? 'border-warning-200 bg-warning-50/40'
                            : 'border-border bg-surface'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-bold text-ink">{info.label}</h2>
                          <span
                            className="font-arabic text-base text-primary-800"
                            dir="rtl"
                            lang="ar"
                          >
                            {info.arabic}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {rowLocked && <Badge variant="neutral">Auto-managed</Badge>}
                          {rowDirty && <Badge variant="warning">Edited</Badge>}
                        </div>
                      </div>

                      <div className={`grid gap-4 ${isJummah ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={azaanId}
                              className="block text-xs font-semibold text-ink"
                            >
                              {info.label} Azaan
                            </label>
                            <span className="text-xs text-ink-muted">
                              {currentAzaan} → {formatTime12h(currentAzaan)}
                            </span>
                          </div>
                          <Input
                            id={azaanId}
                            type="time"
                            step={60}
                            disabled={rowLocked}
                            invalid={Boolean(azaanErr)}
                            aria-describedby={azaanErr ? azaanErrId : undefined}
                            {...register(`prayers.${index}.azaanTime`)}
                          />
                          {azaanErr && (
                            <p
                              id={azaanErrId}
                              role="alert"
                              className="text-xs font-medium text-danger-700"
                            >
                              {azaanErr}
                            </p>
                          )}
                        </div>

                        {isJummah && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor={khutbahId}
                                className="block text-xs font-semibold text-ink"
                              >
                                Khutbah (optional)
                              </label>
                              <span className="text-xs text-ink-muted">
                                {currentKhutbah ? formatTime12h(currentKhutbah) : '—'}
                              </span>
                            </div>
                            <Input
                              id={khutbahId}
                              type="time"
                              step={60}
                              invalid={Boolean(khutbahErr)}
                              {...register(`prayers.${index}.khutbahTime`)}
                            />
                            {khutbahErr && (
                              <p role="alert" className="text-xs font-medium text-danger-700">
                                {khutbahErr}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={jamaatId}
                              className="block text-xs font-semibold text-ink"
                            >
                              {info.label} Jamaat
                            </label>
                            <span className="text-xs text-ink-muted">
                              {currentJamaat} → {formatTime12h(currentJamaat)}
                            </span>
                          </div>
                          <Input
                            id={jamaatId}
                            type="time"
                            step={60}
                            disabled={rowLocked}
                            invalid={Boolean(jamaatErr)}
                            aria-describedby={jamaatErr ? jamaatErrId : undefined}
                            {...register(`prayers.${index}.jamaatTime`)}
                          />
                          {jamaatErr && (
                            <p
                              id={jamaatErrId}
                              role="alert"
                              className="text-xs font-medium text-danger-700"
                            >
                              {jamaatErr}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={!isDirty || isSubmitting}
                  onClick={handleReset}
                >
                  Reset
                </Button>
                <Button
                  type="submit"
                  loading={isSubmitting}
                  disabled={!isDirty || !isValid || isSubmitting}
                >
                  {isSubmitting ? 'Saving...' : 'Save changes'}
                </Button>
              </div>
            </form>
          </Card>

          {/* Live Preview Panel */}
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-base font-bold text-ink">Live Public Preview</h2>
            <PrayerScheduleTable
              prayers={previewPrayers}
              nextPrayer={data?.nextPrayer}
              isFriday={Boolean(data?.isFriday)}
            />
          </div>
        </div>
      )}

      <ConfirmModal
        open={blocker.state === 'blocked'}
        title="Unsaved changes"
        message="You have unsaved prayer timing changes. Leave this page without saving?"
        confirmLabel="Leave page"
        cancelLabel="Stay"
        confirmTone="danger"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default DashboardPrayerTimes;
