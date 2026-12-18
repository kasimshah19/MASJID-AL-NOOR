import { useCallback, useEffect, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Eye, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import {
  ASR_SCHOOL_OPTIONS,
  CALC_METHOD_OPTIONS,
  DAILY_PRAYER_ORDER,
  JAMAAT_RULE_TYPES,
  PERMISSIONS,
  PRAYER_MODES,
  TIME_24H_REGEX,
} from '../../../config/permissions.js';
import {
  getPrayerSettings,
  patchPrayerSettings,
  previewPrayerSettings,
  switchPrayerMode,
  verifyPrayerSettings,
} from '../../../api/prayerSettings.api.js';
import useAuth from '../../../hooks/useAuth.js';
import useDocumentTitle from '../../../hooks/useDocumentTitle.js';
import useFetch from '../../../hooks/useFetch.js';
import { getPrayerLabel } from '../../../utils/prayerLabels.js';
import { formatDate } from '../../../utils/formatDate.js';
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

const toMinutes = (hhmm) => {
  if (!TIME_24H_REGEX.test(hhmm || '')) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const jamaatRuleFormSchema = z
  .object({
    type: z.enum([JAMAAT_RULE_TYPES.FIXED, JAMAAT_RULE_TYPES.OFFSET]),
    fixedTime: z.string().optional().nullable(),
    offsetMinutes: z.coerce.number().int().min(0).max(120),
    roundUpTo: z.coerce.number().int(),
  })
  .superRefine((r, ctx) => {
    if (r.type === JAMAAT_RULE_TYPES.FIXED && !TIME_24H_REGEX.test(r.fixedTime || '')) {
      ctx.addIssue({
        code: 'custom',
        path: ['fixedTime'],
        message: 'HH:mm required for FIXED rule',
      });
    }
  });

const settingsSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  timezone: z.string().trim().min(1),
  calcMethod: z.coerce.number().int().min(0).max(5),
  school: z.coerce.number().int().min(0).max(1),
  azaanOffsets: z.object({
    FAJR: z.coerce.number().int().min(0).max(30),
    ZUHR: z.coerce.number().int().min(0).max(30),
    ASR: z.coerce.number().int().min(0).max(30),
    MAGHRIB: z.coerce.number().int().min(0).max(30),
    ISHA: z.coerce.number().int().min(0).max(30),
  }),
  jamaatRules: z.object({
    FAJR: jamaatRuleFormSchema,
    ZUHR: jamaatRuleFormSchema,
    ASR: jamaatRuleFormSchema,
    MAGHRIB: jamaatRuleFormSchema,
    ISHA: jamaatRuleFormSchema,
  }),
  jummahExtraSessions: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(40),
        azaanTime: z.string().regex(TIME_24H_REGEX, 'HH:mm'),
        khutbahTime: z.string().regex(TIME_24H_REGEX, 'HH:mm'),
        jamaatTime: z.string().regex(TIME_24H_REGEX, 'HH:mm'),
      })
    )
    .max(2),
  ramadan: z.object({
    taraweehTime: z.string().optional().nullable(),
    taraweehRakats: z.string().optional(),
    sehriPrecautionMinutes: z.coerce.number().int().min(0).max(30),
    iftarOffsetMinutes: z.coerce.number().int().min(0).max(10),
  }),
  forbiddenWindows: z.object({
    sunriseMinutes: z.coerce.number().int().min(5).max(45),
    zawalMinutes: z.coerce.number().int().min(2).max(30),
    sunsetMinutes: z.coerce.number().int().min(5).max(45),
  }),
  hijriAdjustmentDays: z.coerce.number().int().min(-2).max(2),
});

const mapToFormValues = (s = {}) => ({
  latitude: s.latitude ?? 21.32,
  longitude: s.longitude ?? 74.57,
  timezone: s.timezone || 'Asia/Kolkata',
  calcMethod: s.calcMethod ?? 1,
  school: s.school ?? 1,
  azaanOffsets: {
    FAJR: s.azaanOffsets?.FAJR ?? 0,
    ZUHR: s.azaanOffsets?.ZUHR ?? 0,
    ASR: s.azaanOffsets?.ASR ?? 0,
    MAGHRIB: s.azaanOffsets?.MAGHRIB ?? 0,
    ISHA: s.azaanOffsets?.ISHA ?? 0,
  },
  jamaatRules: {
    FAJR: s.jamaatRules?.FAJR || { type: 'FIXED', fixedTime: '05:45', offsetMinutes: 15, roundUpTo: 5 },
    ZUHR: s.jamaatRules?.ZUHR || { type: 'FIXED', fixedTime: '13:30', offsetMinutes: 15, roundUpTo: 5 },
    ASR: s.jamaatRules?.ASR || { type: 'FIXED', fixedTime: '17:15', offsetMinutes: 15, roundUpTo: 5 },
    MAGHRIB: s.jamaatRules?.MAGHRIB || { type: 'FIXED', fixedTime: '18:35', offsetMinutes: 5, roundUpTo: 1 },
    ISHA: s.jamaatRules?.ISHA || { type: 'FIXED', fixedTime: '20:30', offsetMinutes: 15, roundUpTo: 5 },
  },
  jummahExtraSessions: s.jummahExtraSessions || [],
  ramadan: {
    taraweehTime: s.ramadan?.taraweehTime || '',
    taraweehRakats: s.ramadan?.taraweehRakats ? String(s.ramadan.taraweehRakats) : '',
    sehriPrecautionMinutes: s.ramadan?.sehriPrecautionMinutes ?? 0,
    iftarOffsetMinutes: s.ramadan?.iftarOffsetMinutes ?? 0,
  },
  forbiddenWindows: {
    sunriseMinutes: s.forbiddenWindows?.sunriseMinutes ?? 15,
    zawalMinutes: s.forbiddenWindows?.zawalMinutes ?? 10,
    sunsetMinutes: s.forbiddenWindows?.sunsetMinutes ?? 20,
  },
  hijriAdjustmentDays: s.hijriAdjustmentDays ?? 0,
});

const buildCleanPayload = (values) => ({
  latitude: Number(values.latitude),
  longitude: Number(values.longitude),
  timezone: values.timezone.trim(),
  calcMethod: Number(values.calcMethod),
  school: Number(values.school),
  azaanOffsets: {
    FAJR: Number(values.azaanOffsets.FAJR),
    ZUHR: Number(values.azaanOffsets.ZUHR),
    ASR: Number(values.azaanOffsets.ASR),
    MAGHRIB: Number(values.azaanOffsets.MAGHRIB),
    ISHA: Number(values.azaanOffsets.ISHA),
  },
  jamaatRules: Object.fromEntries(
    DAILY_PRAYER_ORDER.map((name) => {
      const r = values.jamaatRules[name];
      return [
        name,
        {
          type: r.type,
          fixedTime: r.type === JAMAAT_RULE_TYPES.FIXED ? r.fixedTime : null,
          offsetMinutes: Number(r.offsetMinutes),
          roundUpTo: Number(r.roundUpTo),
        },
      ];
    })
  ),
  jummahExtraSessions: values.jummahExtraSessions || [],
  ramadan: {
    taraweehTime: values.ramadan.taraweehTime?.trim() || null,
    taraweehRakats: values.ramadan.taraweehRakats
      ? Number(values.ramadan.taraweehRakats)
      : null,
    sehriPrecautionMinutes: Number(values.ramadan.sehriPrecautionMinutes),
    iftarOffsetMinutes: Number(values.ramadan.iftarOffsetMinutes),
  },
  forbiddenWindows: {
    sunriseMinutes: Number(values.forbiddenWindows.sunriseMinutes),
    zawalMinutes: Number(values.forbiddenWindows.zawalMinutes),
    sunsetMinutes: Number(values.forbiddenWindows.sunsetMinutes),
  },
  hijriAdjustmentDays: Number(values.hijriAdjustmentDays),
});

const DashboardPrayerSettings = () => {
  useDocumentTitle('Prayer Calculation & Rules');
  const { hasPermission } = useAuth();
  const canVerify = hasPermission(PERMISSIONS.PRAYERS_VERIFY);

  const fetcher = useCallback(({ signal }) => getPrayerSettings({ signal }), []);
  const { data, loading, error, refetch } = useFetch(fetcher, []);

  const [warnings, setWarnings] = useState([]);
  const [invalidationBanner, setInvalidationBanner] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [printedComparison, setPrintedComparison] = useState(() =>
    Object.fromEntries(DAILY_PRAYER_ORDER.map((n) => [n, { azaanTime: '', jamaatTime: '' }]))
  );
  const [toast, setToast] = useState(null);

  const {
    control,
    register,
    handleSubmit,
    reset,
    getValues,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(settingsSchema),
    mode: 'onChange',
    defaultValues: mapToFormValues({}),
  });

  const { fields: extraFields, append, remove } = useFieldArray({
    control,
    name: 'jummahExtraSessions',
  });

  const watchedRules = useWatch({ control, name: 'jamaatRules' });

  useEffect(() => {
    if (data) {
      reset(mapToFormValues(data));
    }
  }, [data, reset]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname
  );

  const onSave = async (values) => {
    setWarnings([]);
    setInvalidationBanner(false);
    try {
      const res = await patchPrayerSettings(buildCleanPayload(values));
      reset(mapToFormValues(res.settings));
      setWarnings(res.warnings || []);
      setInvalidationBanner(Boolean(res.verificationInvalidated));
      refetch();
      setToast({
        tone: 'success',
        message: 'Prayer calculation settings saved.',
      });
    } catch (err) {
      if (Array.isArray(err?.errors)) {
        for (const item of err.errors) {
          if (item?.field) setError(item.field, { type: 'server', message: item.message });
        }
      }
      setToast({
        tone: 'error',
        message: err?.message || 'Could not save prayer settings.',
      });
    }
  };

  const handlePreview = async () => {
    setPreviewLoading(true);
    try {
      const payload = buildCleanPayload(getValues());
      const res = await previewPrayerSettings({ draft: payload, days: 7 });
      setPreviewData(res);
    } catch (err) {
      setToast({
        tone: 'error',
        message: err?.message || 'Could not preview next 7 days.',
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleConfirmVerify = async () => {
    setVerifying(true);
    try {
      await verifyPrayerSettings({ note: verifyNote.trim() });
      setVerifyOpen(false);
      setVerifyNote('');
      setInvalidationBanner(false);
      refetch();
      setToast({
        tone: 'success',
        message: 'Calculation settings marked as verified by Imam.',
      });
    } catch (err) {
      setToast({
        tone: 'error',
        message: err?.message || 'Verification failed.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleModeSwitch = async (nextMode) => {
    setSwitchingMode(true);
    try {
      await switchPrayerMode(nextMode);
      refetch();
      setToast({
        tone: 'success',
        message: `Prayer schedule mode switched to ${nextMode}.`,
      });
    } catch (err) {
      setToast({
        tone: 'error',
        message: err?.message || `Could not switch to ${nextMode} mode.`,
      });
    } finally {
      setSwitchingMode(false);
    }
  };

  const todayPreview = previewData?.days?.[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prayer Calculation & Rules"
        description="Configure location, calculation method, precaution offsets, Jamaat rules, Ramadan settings, and Imam verification."
      />
      <PrayerManagementNav />

      {loading ? (
        <Card>
          <Spinner label="Loading prayer settings..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : (
        <div className="space-y-6">
          {/* Imam Verification Gate & Mode Panel */}
          <Card className="border-primary-200 bg-primary-50/40 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-ink">
                    Imam Verification &amp; Schedule Mode
                  </h2>
                  <Badge variant={data?.mode === PRAYER_MODES.AUTO ? 'success' : 'neutral'}>
                    Mode: {data?.mode}
                  </Badge>
                  {data?.verification?.valid ? (
                    <Badge variant="success">
                      Verified by {data.verification.verifiedByName || 'Imam'}
                      {data.verification.verifiedAt
                        ? ` on ${formatDate(data.verification.verifiedAt)}`
                        : ''}
                    </Badge>
                  ) : (
                    <Badge variant="warning">Not Verified</Badge>
                  )}
                </div>
                <p className="text-xs text-ink-muted">
                  Enabling <strong>AUTO</strong> mode requires coordinates, valid Imam
                  verification for the current settings, and a healthy monthly calculation.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canVerify && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isDirty}
                    title={isDirty ? 'Save changes before verifying' : undefined}
                    onClick={() => setVerifyOpen(true)}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Mark as Verified by Imam
                  </Button>
                )}

                {data?.mode === PRAYER_MODES.MANUAL ? (
                  <Button
                    type="button"
                    size="sm"
                    loading={switchingMode}
                    onClick={() => handleModeSwitch(PRAYER_MODES.AUTO)}
                  >
                    Switch to AUTO Mode
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={switchingMode}
                    onClick={() => handleModeSwitch(PRAYER_MODES.MANUAL)}
                  >
                    Switch to MANUAL Mode
                  </Button>
                )}
              </div>
            </div>

            {invalidationBanner && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-warning-200 bg-warning-50 px-3 py-2 text-xs text-warning-900"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Calculation-sensitive fields changed — prior Imam verification has been
                  invalidated until re-verified.
                </span>
              </div>
            )}
          </Card>

          {warnings.length > 0 && (
            <div
              role="alert"
              className="rounded-2xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-900 space-y-1"
            >
              <p className="font-semibold">Warnings (non-blocking):</p>
              <ul className="list-disc pl-5 text-xs space-y-0.5">
                {warnings.map((w, idx) => (
                  <li key={idx}>{w.message}</li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={handleSubmit(onSave)} className="space-y-6" noValidate>
            {/* Location & Method */}
            <Card className="space-y-4">
              <h2 className="font-display text-lg font-bold text-ink">
                1. Masjid Coordinates &amp; Calculation Method
              </h2>
              <p className="text-xs text-ink-muted">
                Find your masjid&apos;s exact coordinates in Google Maps: right-click the
                building and copy the numbers.
              </p>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="ps-lat" className="block text-xs font-semibold text-ink mb-1">
                    Latitude (-90..90)
                  </label>
                  <Input id="ps-lat" type="number" step="any" {...register('latitude')} />
                  {errors.latitude && (
                    <p role="alert" className="text-xs text-danger-700 mt-1">
                      {errors.latitude.message}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="ps-lon" className="block text-xs font-semibold text-ink mb-1">
                    Longitude (-180..180)
                  </label>
                  <Input id="ps-lon" type="number" step="any" {...register('longitude')} />
                  {errors.longitude && (
                    <p role="alert" className="text-xs text-danger-700 mt-1">
                      {errors.longitude.message}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="ps-tz" className="block text-xs font-semibold text-ink mb-1">
                    Timezone (IANA)
                  </label>
                  <Input id="ps-tz" type="text" {...register('timezone')} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ps-method" className="block text-xs font-semibold text-ink mb-1">
                    Calculation Method
                  </label>
                  <Select id="ps-method" {...register('calcMethod')}>
                    {CALC_METHOD_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </Select>
                  <p className="text-[11px] text-ink-muted mt-1">
                    Fajr/Isha horizon angles; in India Karachi (18°/18°) is common — ask your Imam.
                  </p>
                </div>

                <div>
                  <label htmlFor="ps-school" className="block text-xs font-semibold text-ink mb-1">
                    Asr Juristic School
                  </label>
                  <Select id="ps-school" {...register('school')}>
                    {ASR_SCHOOL_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </Select>
                  <p className="text-[11px] text-ink-muted mt-1">
                    Hanafi (shadow = 2x object length) vs Standard (1x); ask your Imam.
                  </p>
                </div>
              </div>
            </Card>

            {/* Azaan Precaution Offsets & Jamaat Rules */}
            <Card className="space-y-4">
              <h2 className="font-display text-lg font-bold text-ink">
                2. Azaan Precaution (0..+30 min) &amp; Jamaat Rules
              </h2>
              <p className="text-xs text-ink-muted">
                Azaan precaution offsets can only delay after the true calculated start (never negative).
              </p>

              <div className="space-y-3">
                {DAILY_PRAYER_ORDER.map((name) => {
                  const ruleType = watchedRules?.[name]?.type;
                  return (
                    <div
                      key={name}
                      className="rounded-xl border border-border bg-surface p-3 grid gap-3 sm:grid-cols-12 items-end"
                    >
                      <div className="sm:col-span-2 font-bold text-sm text-ink self-center">
                        {getPrayerLabel(name).label}
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor={`offset-${name}`}
                          className="block text-[11px] font-semibold text-ink-muted mb-1"
                        >
                          Azaan +min
                        </label>
                        <Input
                          id={`offset-${name}`}
                          type="number"
                          min="0"
                          max="30"
                          {...register(`azaanOffsets.${name}`)}
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label
                          htmlFor={`rtype-${name}`}
                          className="block text-[11px] font-semibold text-ink-muted mb-1"
                        >
                          Jamaat Mode
                        </label>
                        <Select id={`rtype-${name}`} {...register(`jamaatRules.${name}.type`)}>
                          <option value={JAMAAT_RULE_TYPES.FIXED}>Fixed Time</option>
                          <option value={JAMAAT_RULE_TYPES.OFFSET}>Offset after Azaan</option>
                        </Select>
                      </div>

                      {ruleType === JAMAAT_RULE_TYPES.FIXED ? (
                        <div className="sm:col-span-5">
                          <label
                            htmlFor={`rfixed-${name}`}
                            className="block text-[11px] font-semibold text-ink-muted mb-1"
                          >
                            Fixed Jamaat Time
                          </label>
                          <Input
                            id={`rfixed-${name}`}
                            type="time"
                            step={60}
                            {...register(`jamaatRules.${name}.fixedTime`)}
                          />
                        </div>
                      ) : (
                        <>
                          <div className="sm:col-span-3">
                            <label
                              htmlFor={`roffset-${name}`}
                              className="block text-[11px] font-semibold text-ink-muted mb-1"
                            >
                              Delay (0..120m)
                            </label>
                            <Input
                              id={`roffset-${name}`}
                              type="number"
                              min="0"
                              max="120"
                              {...register(`jamaatRules.${name}.offsetMinutes`)}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label
                              htmlFor={`rround-${name}`}
                              className="block text-[11px] font-semibold text-ink-muted mb-1"
                            >
                              Round Up
                            </label>
                            <Select id={`rround-${name}`} {...register(`jamaatRules.${name}.roundUpTo`)}>
                              <option value="1">1m</option>
                              <option value="5">5m</option>
                              <option value="10">10m</option>
                            </Select>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Extra Jumu'ah Sessions, Ramadan, Forbidden Windows, Hijri Adj */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-ink">
                    3. Extra Jumu&apos;ah Sessions (Max 2)
                  </h2>
                  {extraFields.length < 2 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        append({
                          label: `Jumu'ah Session ${extraFields.length + 2}`,
                          azaanTime: '13:45',
                          khutbahTime: '13:55',
                          jamaatTime: '14:15',
                        })
                      }
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Session
                    </Button>
                  )}
                </div>

                {extraFields.length === 0 ? (
                  <p className="text-xs text-ink-muted">
                    Primary Jumu&apos;ah is configured on the Timings tab. Add extra sessions
                    here if your masjid holds multiple Jumu&apos;ah congregations.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {extraFields.map((field, idx) => (
                      <div key={field.id} className="rounded-xl border border-border p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Input
                            aria-label={`Extra Jumu'ah ${idx + 1} label`}
                            {...register(`jummahExtraSessions.${idx}.label`)}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => remove(idx)}
                            aria-label="Remove session"
                          >
                            <Trash2 className="h-4 w-4 text-danger-700" aria-hidden="true" />
                          </Button>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <span className="text-[11px] text-ink-muted block">Azaan</span>
                            <Input type="time" step={60} {...register(`jummahExtraSessions.${idx}.azaanTime`)} />
                          </div>
                          <div>
                            <span className="text-[11px] text-ink-muted block">Khutbah</span>
                            <Input type="time" step={60} {...register(`jummahExtraSessions.${idx}.khutbahTime`)} />
                          </div>
                          <div>
                            <span className="text-[11px] text-ink-muted block">Jamaat</span>
                            <Input type="time" step={60} {...register(`jummahExtraSessions.${idx}.jamaatTime`)} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-4">
                <h2 className="font-display text-lg font-bold text-ink">
                  4. Ramadan, Forbidden Windows &amp; Hijri
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ram-taraweeh" className="block text-xs font-semibold text-ink mb-1">
                      Taraweeh Time
                    </label>
                    <Input id="ram-taraweeh" type="time" step={60} {...register('ramadan.taraweehTime')} />
                  </div>
                  <div>
                    <label htmlFor="ram-rakats" className="block text-xs font-semibold text-ink mb-1">
                      Taraweeh Rakats
                    </label>
                    <Select id="ram-rakats" {...register('ramadan.taraweehRakats')}>
                      <option value="">Not specified</option>
                      <option value="8">8 Rakats</option>
                      <option value="20">20 Rakats</option>
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="ram-sehri" className="block text-xs font-semibold text-ink mb-1">
                      Sehri Precaution (-min)
                    </label>
                    <Input id="ram-sehri" type="number" min="0" max="30" {...register('ramadan.sehriPrecautionMinutes')} />
                  </div>
                  <div>
                    <label htmlFor="ram-iftar" className="block text-xs font-semibold text-ink mb-1">
                      Iftar Offset (+min)
                    </label>
                    <Input id="ram-iftar" type="number" min="0" max="10" {...register('ramadan.iftarOffsetMinutes')} />
                  </div>
                  <div>
                    <label htmlFor="fw-sun" className="block text-xs font-semibold text-ink mb-1">
                      Sunrise Window (m)
                    </label>
                    <Input id="fw-sun" type="number" min="5" max="45" {...register('forbiddenWindows.sunriseMinutes')} />
                  </div>
                  <div>
                    <label htmlFor="fw-zawal" className="block text-xs font-semibold text-ink mb-1">
                      Zawal Window (m)
                    </label>
                    <Input id="fw-zawal" type="number" min="2" max="30" {...register('forbiddenWindows.zawalMinutes')} />
                  </div>
                  <div>
                    <label htmlFor="fw-sunset" className="block text-xs font-semibold text-ink mb-1">
                      Pre-sunset Window (m)
                    </label>
                    <Input id="fw-sunset" type="number" min="5" max="45" {...register('forbiddenWindows.sunsetMinutes')} />
                  </div>
                  <div>
                    <label htmlFor="hijri-adj" className="block text-xs font-semibold text-ink mb-1">
                      Hijri Adjust (-2..+2 d)
                    </label>
                    <Input id="hijri-adj" type="number" min="-2" max="2" {...register('hijriAdjustmentDays')} />
                  </div>
                </div>
              </Card>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                loading={previewLoading}
                onClick={handlePreview}
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Preview Next 7 Days
              </Button>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!isDirty || isSubmitting}
                  onClick={() => data && reset(mapToFormValues(data))}
                >
                  Reset
                </Button>
                <Button type="submit" loading={isSubmitting} disabled={!isDirty || isSubmitting}>
                  Save Settings
                </Button>
              </div>
            </div>
          </form>

          {/* 7-day Preview Table vs Current Public Times */}
          {previewData?.days?.length > 0 && (
            <Card className="space-y-4">
              <h2 className="font-display text-lg font-bold text-ink">
                7-Day Draft Preview vs Current Public Schedule
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-surface-muted text-ink-muted uppercase">
                    <tr>
                      <th className="px-3 py-2">Date</th>
                      {DAILY_PRAYER_ORDER.map((n) => (
                        <th key={n} className="px-2 py-2">
                          {getPrayerLabel(n).label} (Draft / Current)
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {previewData.days.map((day, idx) => {
                      const curDay = previewData.currentDays?.[idx];
                      return (
                        <tr key={day.date}>
                          <td className="px-3 py-2 font-medium whitespace-nowrap">
                            {day.date} ({day.weekday})
                          </td>
                          {DAILY_PRAYER_ORDER.map((pName) => {
                            const dp = day.dailyPrayersAll.find((x) => x.name === pName);
                            const cp = curDay?.dailyPrayersAll?.find((x) => x.name === pName);
                            return (
                              <td key={pName} className="px-2 py-2 whitespace-nowrap">
                                <span className="font-semibold text-primary-900">
                                  {dp?.azaanTime}/{dp?.jamaatTime}
                                </span>{' '}
                                <span className="text-ink-muted">
                                  ({cp?.azaanTime}/{cp?.jamaatTime})
                                </span>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Printed Timetable Comparison Helper */}
          <Card className="space-y-3">
            <h2 className="font-display text-base font-bold text-ink">
              Compare With Printed Timetable (Local Verification Helper)
            </h2>
            <p className="text-xs text-ink-muted">
              Optional local table for the Imam to compare against a printed masjid calendar.
              Differences greater than 2 minutes from previewed/calculated start times are highlighted.
            </p>
            <div className="grid gap-3 sm:grid-cols-5">
              {DAILY_PRAYER_ORDER.map((name) => {
                const printed = printedComparison[name];
                const previewP = todayPreview?.dailyPrayersAll?.find((p) => p.name === name);
                const diffA =
                  toMinutes(printed.azaanTime) !== null && toMinutes(previewP?.azaanTime) !== null
                    ? Math.abs(toMinutes(printed.azaanTime) - toMinutes(previewP.azaanTime))
                    : 0;
                const highlight = diffA > 2;

                return (
                  <div
                    key={name}
                    className={`rounded-xl border p-2.5 space-y-1.5 ${
                      highlight ? 'border-warning-400 bg-warning-50' : 'border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{getPrayerLabel(name).label}</span>
                      {highlight && <Badge variant="warning">&gt;2m ({diffA}m)</Badge>}
                    </div>
                    <Input
                      type="time"
                      step={60}
                      aria-label={`Printed ${name} Azaan`}
                      value={printed.azaanTime}
                      onChange={(e) =>
                        setPrintedComparison((prev) => ({
                          ...prev,
                          [name]: { ...prev[name], azaanTime: e.target.value },
                        }))
                      }
                    />
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      <ConfirmModal
        open={verifyOpen}
        title="Verify Calculation Settings"
        message={`Confirm coordinates (${data?.latitude}, ${data?.longitude}), method ID ${data?.calcMethod}, Asr school ${
          data?.school === 1 ? 'Hanafi' : 'Standard'
        }, azaan offsets, and Sehri/Iftar settings as verified by Imam?`}
        confirmLabel="Mark as Verified"
        loading={verifying}
        onCancel={() => !verifying && setVerifyOpen(false)}
        onConfirm={handleConfirmVerify}
      >
        <div className="pt-2">
          <label htmlFor="verify-note" className="block text-xs font-semibold text-ink mb-1">
            Verification note (optional)
          </label>
          <Input
            id="verify-note"
            value={verifyNote}
            maxLength={200}
            onChange={(e) => setVerifyNote(e.target.value)}
            placeholder="e.g. Checked against Dondaicha timetable"
          />
        </div>
      </ConfirmModal>

      <ConfirmModal
        open={blocker.state === 'blocked'}
        title="Unsaved changes"
        message="You have unsaved prayer settings. Leave without saving?"
        confirmLabel="Leave page"
        cancelLabel="Stay"
        variant="danger"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default DashboardPrayerSettings;
