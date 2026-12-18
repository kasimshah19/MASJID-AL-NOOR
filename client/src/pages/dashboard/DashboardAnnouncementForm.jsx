import { useCallback, useEffect, useState } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_VALUES,
  PERMISSIONS,
} from '../../config/permissions.js';
import {
  create as createAnnouncement,
  getById as getAnnouncementById,
  update as updateAnnouncement,
} from '../../api/announcements.api.js';
import { toDateTimeLocalValue } from '../../utils/formatDate.js';
import { getAnnouncementMeta } from '../../utils/announcementMeta.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import FormField from '../../components/ui/FormField.jsx';
import Input from '../../components/ui/Input.jsx';
import Select from '../../components/ui/Select.jsx';
import Textarea from '../../components/ui/Textarea.jsx';
import Button from '../../components/ui/Button.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ConfirmModal from '../../components/ui/ConfirmModal.jsx';
import Toast from '../../components/ui/Toast.jsx';

const announcementFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(120, 'Title cannot exceed 120 characters'),
  content: z
    .string()
    .trim()
    .min(10, 'Content must be at least 10 characters')
    .max(5000, 'Content cannot exceed 5000 characters'),
  category: z.enum(ANNOUNCEMENT_CATEGORY_VALUES),
  isPinned: z.boolean(),
  eventDate: z.string().optional(),
});

const DEFAULT_VALUES = {
  title: '',
  content: '',
  category: ANNOUNCEMENT_CATEGORIES.NOTICE,
  isPinned: false,
  eventDate: '',
};

const DashboardAnnouncementForm = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  useDocumentTitle(isEdit ? 'Edit Announcement' : 'New Announcement');

  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const [toast, setToast] = useState(null);
  const [pendingRedirectToast, setPendingRedirectToast] = useState(null);

  const fetchExisting = useCallback(
    ({ signal }) => {
      if (!isEdit) return Promise.resolve(null);
      return getAnnouncementById(id, { signal });
    },
    [id, isEdit]
  );

  const {
    data: existing,
    loading: loadingExisting,
    error: loadError,
    refetch,
  } = useFetch(fetchExisting, [id, isEdit]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(announcementFormSchema),
    mode: 'onBlur',
    defaultValues: DEFAULT_VALUES,
  });

  const watchedTitle = useWatch({ control, name: 'title', defaultValue: '' });
  const watchedContent = useWatch({ control, name: 'content', defaultValue: '' });
  const watchedCategory = useWatch({
    control,
    name: 'category',
    defaultValue: ANNOUNCEMENT_CATEGORIES.NOTICE,
  });

  useEffect(() => {
    if (isEdit && existing) {
      reset({
        title: existing.title || '',
        content: existing.content || '',
        category: existing.category || ANNOUNCEMENT_CATEGORIES.NOTICE,
        isPinned: Boolean(existing.isPinned),
        eventDate: toDateTimeLocalValue(existing.eventDate),
      });
    }
  }, [isEdit, existing, reset]);

  // Clear eventDate whenever category switches away from PROGRAM
  useEffect(() => {
    if (watchedCategory !== ANNOUNCEMENT_CATEGORIES.PROGRAM) {
      setValue('eventDate', '', { shouldDirty: false });
    }
  }, [watchedCategory, setValue]);

  // Warn before closing or reloading tab while dirty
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
      !pendingRedirectToast &&
      isDirty &&
      currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (!pendingRedirectToast || isDirty) return;
    if (blocker.state === 'blocked') {
      blocker.proceed?.();
      return;
    }
    navigate('/dashboard/announcements', {
      replace: true,
      state: { toast: pendingRedirectToast },
    });
  }, [pendingRedirectToast, isDirty, blocker, navigate]);

  const canEditAny = hasPermission(PERMISSIONS.ANNOUNCEMENTS_UPDATE_ANY);
  const isNotOwnerOnEdit =
    isEdit &&
    existing &&
    !canEditAny &&
    String(existing.author?._id || '') !== String(user?._id || '');

  const onSubmit = async (values) => {
    const isProgram = values.category === ANNOUNCEMENT_CATEGORIES.PROGRAM;
    let serializedEventDate = null;

    if (isProgram && values.eventDate) {
      const parsed = new Date(values.eventDate);
      if (Number.isNaN(parsed.getTime())) {
        setError('eventDate', { type: 'manual', message: 'Invalid event date' });
        return;
      }
      serializedEventDate = parsed.toISOString();
    }

    const payload = {
      title: values.title.trim(),
      content: values.content.trim(),
      category: values.category,
      isPinned: Boolean(values.isPinned),
      eventDate: serializedEventDate,
    };

    try {
      if (isEdit) {
        await updateAnnouncement(id, payload);
      } else {
        await createAnnouncement(payload);
      }

      reset(values);
      setPendingRedirectToast({
        tone: 'success',
        message: isEdit
          ? 'Announcement updated successfully.'
          : 'Announcement published successfully.',
      });
    } catch (err) {
      if (Array.isArray(err?.errors)) {
        for (const item of err.errors) {
          if (item?.field) {
            setError(item.field, { type: 'server', message: item.message });
          }
        }
      }

      if (err?.status === 404) {
        reset();
        setPendingRedirectToast({
          tone: 'error',
          message: err?.message || 'Announcement no longer exists.',
        });
        return;
      }

      setToast({
        tone: 'error',
        message: err?.message || 'Failed to save announcement.',
      });
    }
  };

  if (isEdit && loadingExisting) {
    return (
      <Card>
        <Spinner label="Loading announcement..." />
      </Card>
    );
  }

  if (isEdit && loadError) {
    if (loadError.status === 400 || loadError.status === 404) {
      return (
        <EmptyState
          title="Announcement not found"
          description="It may have been deleted or the link is invalid."
          action={
            <Button to="/dashboard/announcements" variant="primary" size="sm">
              Back to announcements
            </Button>
          }
        />
      );
    }
    return <ErrorMessage error={loadError} onRetry={refetch} />;
  }

  if (isNotOwnerOnEdit) {
    return (
      <EmptyState
        title="You can only edit your own announcements"
        description="Imam accounts can create announcements and edit their own posts. Contact an Admin to modify someone else's announcement."
        action={
          <Button to="/dashboard/announcements" variant="outline" size="sm">
            Back to announcements
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title={isEdit ? 'Edit Announcement' : 'New Announcement'}
        description="Content is published safely as plain text (HTML tags are not interpreted)."
        actions={
          <Button to="/dashboard/announcements" variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to list
          </Button>
        }
      />

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <FormField
            id="announcement-title"
            label="Title"
            hint={`${watchedTitle.trim().length} / 120 characters (min 3)`}
            error={errors.title?.message}
            required
          >
            <Input
              maxLength={120}
              placeholder="e.g., Ramadan Taraweeh Schedule"
              {...register('title')}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="announcement-category"
              label="Category"
              error={errors.category?.message}
              required
            >
              <Select {...register('category')}>
                {ANNOUNCEMENT_CATEGORY_VALUES.map((cat) => (
                  <option key={cat} value={cat}>
                    {getAnnouncementMeta(cat).label}
                  </option>
                ))}
              </Select>
            </FormField>

            {watchedCategory === ANNOUNCEMENT_CATEGORIES.PROGRAM && (
              <FormField
                id="announcement-event-date"
                label="Event Date & Time"
                hint="Shown on the public Upcoming Programs list"
                error={errors.eventDate?.message}
              >
                <Input type="datetime-local" {...register('eventDate')} />
              </FormField>
            )}
          </div>

          <FormField
            id="announcement-content"
            label="Content"
            hint={`${watchedContent.trim().length} / 5000 characters (min 10)`}
            error={errors.content?.message}
            required
          >
            <Textarea
              rows={7}
              maxLength={5000}
              placeholder="Write clear details for the congregation..."
              {...register('content')}
            />
          </FormField>

          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-ink cursor-pointer select-none">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-border-strong text-primary-700 focus:ring-primary-600"
              {...register('isPinned')}
            />
            <span>Pin this announcement to the top of the list</span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-border">
            <Button to="/dashboard/announcements" variant="outline">
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {isSubmitting
                ? 'Saving...'
                : isEdit
                ? 'Save changes'
                : 'Publish announcement'}
            </Button>
          </div>
        </form>
      </Card>

      <ConfirmModal
        open={blocker.state === 'blocked'}
        title="Unsaved changes"
        message="You have unsaved changes in this announcement. Leave without saving?"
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

export default DashboardAnnouncementForm;
