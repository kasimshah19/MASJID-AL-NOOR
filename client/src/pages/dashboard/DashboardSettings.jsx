import { useCallback, useEffect, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ExternalLink } from 'lucide-react';
import {
  getAdminSettingsMeta,
  getSettings,
  updateSettings,
} from '../../api/settings.api.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { formatDateTime, formatRelative } from '../../utils/formatDate.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import FormField from '../../components/ui/FormField.jsx';
import Input from '../../components/ui/Input.jsx';
import Textarea from '../../components/ui/Textarea.jsx';
import Button from '../../components/ui/Button.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import ConfirmModal from '../../components/ui/ConfirmModal.jsx';
import Toast from '../../components/ui/Toast.jsx';
import ImageUploaderCard from '../../components/dashboard/ImageUploaderCard.jsx';

const PHONE_REGEX = /^[0-9+\-()\s]{7,20}$/;
const WHATSAPP_REGEX = /^\+?\d{8,15}$/;
const ALLOWED_GOOGLE_HOSTS = [
  'www.google.com',
  'google.com',
  'maps.google.com',
  'maps.app.goo.gl',
  'goo.gl',
];

const optionalHttpsUrl = (hosts, label, requireMapsPath = false) =>
  z
    .string()
    .trim()
    .refine((val) => {
      if (val === '') return true;
      try {
        const parsed = new URL(val);
        if (parsed.protocol !== 'https:') return false;
        const host = parsed.hostname.toLowerCase();
        if (!hosts.includes(host)) return false;
        if (
          requireMapsPath &&
          (host === 'google.com' || host === 'www.google.com')
        ) {
          return parsed.pathname.startsWith('/maps');
        }
        return true;
      } catch {
        return false;
      }
    }, `Enter a valid https:// ${label} URL`);

const settingsFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Masjid name must be at least 2 characters')
    .max(80, 'Masjid name cannot exceed 80 characters'),
  arabicName: z
    .string()
    .trim()
    .min(2, 'Arabic name must be at least 2 characters')
    .max(80, 'Arabic name cannot exceed 80 characters'),
  tagline: z.string().trim().max(120, 'Tagline cannot exceed 120 characters'),
  welcomeMessage: z
    .string()
    .trim()
    .max(600, 'Welcome message cannot exceed 600 characters'),
  establishedYear: z
    .string()
    .trim()
    .refine((val) => {
      if (val === '') return true;
      const num = Number(val);
      return (
        Number.isInteger(num) &&
        num >= 1000 &&
        num <= new Date().getFullYear()
      );
    }, `Year must be between 1000 and ${new Date().getFullYear()}`),
  openingNote: z
    .string()
    .trim()
    .max(200, 'Opening note cannot exceed 200 characters'),
  address: z.string().trim().max(300, 'Address cannot exceed 300 characters'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || (PHONE_REGEX.test(val) && /\d{4,}/.test(val)),
      'Phone must be 7-20 chars using digits, spaces, +, -, or ()'
    ),
  email: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || z.string().email().safeParse(val).success,
      'Please enter a valid email address'
    ),
  whatsappNumber: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || WHATSAPP_REGEX.test(val),
      'WhatsApp number must be 8-15 digits with optional +'
    ),
  googleMapsUrl: optionalHttpsUrl(ALLOWED_GOOGLE_HOSTS, 'Google Maps', true),
  aboutText: z.string().trim().max(3000, 'About text cannot exceed 3000 characters'),
  facebookUrl: optionalHttpsUrl(
    ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com'],
    'Facebook'
  ),
  instagramUrl: optionalHttpsUrl(
    ['instagram.com', 'www.instagram.com'],
    'Instagram'
  ),
  youtubeUrl: optionalHttpsUrl(
    ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'],
    'YouTube'
  ),
});

const toFormValues = (settings) => ({
  name: settings?.name || '',
  arabicName: settings?.arabicName || '',
  tagline: settings?.tagline || '',
  welcomeMessage: settings?.welcomeMessage || '',
  establishedYear:
    settings?.establishedYear !== null && settings?.establishedYear !== undefined
      ? String(settings.establishedYear)
      : '',
  openingNote: settings?.openingNote || '',
  address: settings?.address || '',
  phone: settings?.phone || '',
  email: settings?.email || '',
  whatsappNumber: settings?.whatsappNumber || '',
  googleMapsUrl: settings?.googleMapsUrl || '',
  aboutText: settings?.aboutText || '',
  facebookUrl: settings?.facebookUrl || '',
  instagramUrl: settings?.instagramUrl || '',
  youtubeUrl: settings?.youtubeUrl || '',
});

const SettingsFormPanel = ({
  initialSettings,
  uploadsEnabled,
  onSettingsUpdated,
  onToast,
}) => {
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, dirtyFields, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(settingsFormSchema),
    mode: 'onBlur',
    defaultValues: toFormValues(initialSettings),
  });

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

  const watchedName = useWatch({ control, name: 'name', defaultValue: initialSettings?.name || '' });
  const watchedArabic = useWatch({
    control,
    name: 'arabicName',
    defaultValue: initialSettings?.arabicName || '',
  });
  const watchedTagline = useWatch({
    control,
    name: 'tagline',
    defaultValue: initialSettings?.tagline || '',
  });
  const watchedAbout = useWatch({
    control,
    name: 'aboutText',
    defaultValue: initialSettings?.aboutText || '',
  });

  const onSubmit = async (values) => {
    const patch = {};
    for (const key of Object.keys(dirtyFields)) {
      if (!dirtyFields[key]) continue;
      if (key === 'establishedYear') {
        patch.establishedYear = values.establishedYear
          ? Number(values.establishedYear)
          : null;
      } else {
        patch[key] = typeof values[key] === 'string' ? values[key].trim() : values[key];
      }
    }

    if (Object.keys(patch).length === 0) {
      reset(values);
      return;
    }

    try {
      const updated = await updateSettings(patch);
      onSettingsUpdated(updated);
      reset(toFormValues(updated));
      onToast({ tone: 'success', message: 'Masjid settings saved successfully.' });
    } catch (err) {
      if (Array.isArray(err?.errors)) {
        for (const item of err.errors) {
          if (item?.field) {
            setError(item.field, { type: 'server', message: item.message });
          }
        }
      }

      onToast({
        tone: 'error',
        message: err?.message || 'Failed to save masjid settings.',
      });
    }
  };

  const handleReset = () => {
    reset(toFormValues(initialSettings));
  };

  return (
    <div className="space-y-6">
      {/* Live Hero Mini Preview */}
      <Card padding="none" className="overflow-hidden border-primary-900">
        <div className="relative bg-primary-950 text-white px-6 py-8">
          <img
            src={initialSettings?.heroImageUrl || '/images/hero-default.svg'}
            alt="Hero mini preview"
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-primary-950/90 via-primary-950/75 to-primary-950/60"
          />
          <div className="relative z-10 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent-200">
              Hero Preview
            </p>
            <p className="font-arabic text-2xl text-accent-200" dir="rtl" lang="ar">
              {watchedArabic || 'مسجد النور'}
            </p>
            <p className="font-display text-2xl font-bold text-white">
              {watchedName || 'MASJID AL-NOOR'}
            </p>
            {watchedTagline && (
              <p className="text-sm text-primary-100">{watchedTagline}</p>
            )}
          </div>
        </div>
      </Card>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        {/* Basic Info */}
        <Card className="space-y-5">
          <div>
            <h2 className="text-base font-bold text-ink">Basic Info</h2>
            <p className="text-xs text-ink-muted">
              Masjid identity displayed in the hero banner, navbar, and welcome section.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="settings-name"
              label="Masjid Name"
              error={errors.name?.message}
              required
            >
              <Input {...register('name')} />
            </FormField>

            <FormField
              id="settings-arabicName"
              label="Arabic Name"
              error={errors.arabicName?.message}
              required
            >
              <Input
                dir="rtl"
                lang="ar"
                className="font-arabic text-lg"
                {...register('arabicName')}
              />
            </FormField>

            <FormField
              id="settings-tagline"
              label="Tagline"
              error={errors.tagline?.message}
            >
              <Input placeholder="e.g., House of Light" {...register('tagline')} />
            </FormField>

            <FormField
              id="settings-establishedYear"
              label="Established Year"
              error={errors.establishedYear?.message}
            >
              <Input
                type="number"
                placeholder="e.g., 1998"
                {...register('establishedYear')}
              />
            </FormField>
          </div>

          <FormField
            id="settings-openingNote"
            label="Opening Note"
            hint="Short visitor availability note (max 200 chars)"
            error={errors.openingNote?.message}
          >
            <Input
              placeholder="e.g., Open daily for all five congregational prayers"
              {...register('openingNote')}
            />
          </FormField>

          <FormField
            id="settings-welcomeMessage"
            label="Welcome Message"
            hint="Displayed in the Home Welcome section (max 600 chars)"
            error={errors.welcomeMessage?.message}
          >
            <Textarea rows={3} {...register('welcomeMessage')} />
          </FormField>
        </Card>

        {/* Contact & Map */}
        <Card className="space-y-5">
          <div>
            <h2 className="text-base font-bold text-ink">Contact &amp; Map</h2>
            <p className="text-xs text-ink-muted">
              Displayed on the Contact page, Home teaser, and website footer.
            </p>
          </div>

          <FormField
            id="settings-address"
            label="Address"
            error={errors.address?.message}
          >
            <Textarea rows={2} {...register('address')} />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              id="settings-phone"
              label="Phone"
              error={errors.phone?.message}
            >
              <Input placeholder="+91 98765 43210" {...register('phone')} />
            </FormField>

            <FormField
              id="settings-email"
              label="Email"
              error={errors.email?.message}
            >
              <Input
                type="email"
                placeholder="info@masjidalnoor.com"
                {...register('email')}
              />
            </FormField>

            <FormField
              id="settings-whatsappNumber"
              label="WhatsApp Number"
              hint="8-15 digits with optional +"
              error={errors.whatsappNumber?.message}
            >
              <Input placeholder="+919876543210" {...register('whatsappNumber')} />
            </FormField>
          </div>

          <FormField
            id="settings-googleMapsUrl"
            label="Google Maps URL"
            hint="Google Maps -> Share -> Embed a map -> copy only the src URL from the iframe"
            error={errors.googleMapsUrl?.message}
          >
            <Input
              type="url"
              placeholder="https://www.google.com/maps/embed?pb=..."
              {...register('googleMapsUrl')}
            />
          </FormField>
        </Card>

        {/* About */}
        <Card className="space-y-4">
          <div>
            <h2 className="text-base font-bold text-ink">About Page Overview</h2>
            <p className="text-xs text-ink-muted">
              Plain-text narrative displayed on the public About page.
            </p>
          </div>

          <FormField
            id="settings-aboutText"
            label="About Text"
            hint={`${watchedAbout.length} / 3000 characters`}
            error={errors.aboutText?.message}
          >
            <Textarea rows={5} maxLength={3000} {...register('aboutText')} />
          </FormField>
        </Card>

        {/* Social Links */}
        <Card className="space-y-4">
          <div>
            <h2 className="text-base font-bold text-ink">Social Links</h2>
            <p className="text-xs text-ink-muted">
              Optional official https:// channels shown in the Contact page and footer.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              id="settings-facebookUrl"
              label="Facebook URL"
              error={errors.facebookUrl?.message}
            >
              <Input
                type="url"
                placeholder="https://facebook.com/..."
                {...register('facebookUrl')}
              />
            </FormField>

            <FormField
              id="settings-instagramUrl"
              label="Instagram URL"
              error={errors.instagramUrl?.message}
            >
              <Input
                type="url"
                placeholder="https://instagram.com/..."
                {...register('instagramUrl')}
              />
            </FormField>

            <FormField
              id="settings-youtubeUrl"
              label="YouTube URL"
              error={errors.youtubeUrl?.message}
            >
              <Input
                type="url"
                placeholder="https://youtube.com/@..."
                {...register('youtubeUrl')}
              />
            </FormField>
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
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
            disabled={!isDirty || isSubmitting}
          >
            {isSubmitting ? 'Saving...' : 'Save changes'}
          </Button>
        </div>
      </form>

      {/* Images Management Card (independent immediate uploads) */}
      <div className="space-y-3 pt-2 border-t border-border">
        <div>
          <h2 className="text-base font-bold text-ink">Images</h2>
          <p className="text-xs text-ink-muted">
            Upload verified JPEG, PNG, or WebP images (max 5 MB) for the hero backdrop
            and welcome section.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <ImageUploaderCard
            kind="hero"
            title="Hero Image"
            description="Full-screen backdrop for the Home hero banner (max 2400px wide)."
            imageUrl={initialSettings?.heroImageUrl}
            fallbackSrc="/images/hero-default.svg"
            uploadsEnabled={uploadsEnabled}
            onSuccess={(updated, message) => {
              onSettingsUpdated(updated);
              onToast({ tone: 'success', message });
            }}
            onError={(message) => onToast({ tone: 'error', message })}
          />

          <ImageUploaderCard
            kind="photo"
            title="Masjid Photo"
            description="Featured framed photo on Welcome & About sections (max 1200px wide)."
            imageUrl={initialSettings?.photoUrl}
            fallbackSrc="/images/masjid-default.svg"
            uploadsEnabled={uploadsEnabled}
            onSuccess={(updated, message) => {
              onSettingsUpdated(updated);
              onToast({ tone: 'success', message });
            }}
            onError={(message) => onToast({ tone: 'error', message })}
          />
        </div>
      </div>

      <ConfirmModal
        open={blocker.state === 'blocked'}
        title="Unsaved changes"
        message="You have unsaved masjid settings changes. Leave this page without saving?"
        confirmLabel="Leave page"
        cancelLabel="Stay"
        confirmTone="danger"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
    </div>
  );
};

const DashboardSettings = () => {
  useDocumentTitle('Masjid Settings');

  const fetchAll = useCallback(async ({ signal }) => {
    const [settings, adminMeta] = await Promise.all([
      getSettings({ signal }),
      getAdminSettingsMeta({ signal }),
    ]);
    return { settings, adminMeta };
  }, []);

  const { data, loading, error, refetch } = useFetch(fetchAll, []);
  const [liveSettings, setLiveSettings] = useState(null);
  const [toast, setToast] = useState(null);

  const activeSettings = liveSettings ?? data?.settings;
  const uploadsEnabled = Boolean(data?.adminMeta?.uploadsEnabled);

  const updatedLine = activeSettings?.updatedAt
    ? `Last updated${
        activeSettings?.updatedBy?.name
          ? ` by ${activeSettings.updatedBy.name}`
          : ''
      } ${formatRelative(activeSettings.updatedAt)} (${formatDateTime(
        activeSettings.updatedAt
      )})`
    : 'Configure public masjid identity, contact details, social links, and images.';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Masjid Settings"
        description={updatedLine}
        actions={
          <Button to="/" variant="outline" size="sm">
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            View public site
          </Button>
        }
      />

      {loading ? (
        <Card>
          <Spinner label="Loading masjid settings..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : activeSettings ? (
        <SettingsFormPanel
          initialSettings={activeSettings}
          uploadsEnabled={uploadsEnabled}
          onSettingsUpdated={setLiveSettings}
          onToast={setToast}
        />
      ) : null}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default DashboardSettings;
