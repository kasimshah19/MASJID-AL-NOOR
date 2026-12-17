import { useId, useRef, useState } from 'react';
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import {
  deleteSettingsImage,
  uploadSettingsImage,
} from '../../api/settings.api.js';
import Card from '../ui/Card.jsx';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import ConfirmModal from '../ui/ConfirmModal.jsx';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

/**
 * Validated single-image uploader (hero or masjid photo) with drag-and-drop,
 * client type/size checks, progress indicator, and ConfirmModal deletion.
 */
const ImageUploaderCard = ({
  kind,
  title,
  description,
  imageUrl,
  fallbackSrc,
  uploadsEnabled = false,
  onSuccess,
  onError,
}) => {
  const inputId = useId();
  const fileInputRef = useRef(null);

  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [localError, setLocalError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const validateFile = (file) => {
    if (!file) return 'Please choose an image file.';
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Only JPEG, PNG, and WebP images are allowed.';
    }
    if (file.size > MAX_FILE_SIZE) {
      return 'Image size must not exceed 5 MB.';
    }
    return '';
  };

  const handleFile = async (file) => {
    if (!uploadsEnabled || uploading) return;

    const validationError = validateFile(file);
    if (validationError) {
      setLocalError(validationError);
      onError?.(validationError);
      return;
    }

    setLocalError('');
    setUploading(true);
    setProgress(0);

    try {
      const updated = await uploadSettingsImage(kind, file, (event) => {
        if (event.total) {
          setProgress(Math.round((event.loaded / event.total) * 100));
        }
      });
      onSuccess?.(updated, `${title} uploaded successfully.`);
    } catch (err) {
      const msg = err?.message || `Failed to upload ${title.toLowerCase()}.`;
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setUploading(false);
      setProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemove = async () => {
    setDeleting(true);
    try {
      const updated = await deleteSettingsImage(kind);
      setConfirmOpen(false);
      onSuccess?.(updated, `${title} removed. Reverted to default image.`);
    } catch (err) {
      const msg = err?.message || 'Failed to remove custom image.';
      setLocalError(msg);
      onError?.(msg);
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const activePreview = imageUrl || fallbackSrc;

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-ink">{title}</h3>
          <p className="text-xs text-ink-muted mt-0.5">{description}</p>
        </div>
        <Badge variant={imageUrl ? 'primary' : 'neutral'}>
          {imageUrl ? 'Custom image' : 'Bundled default'}
        </Badge>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-primary-950 aspect-video max-h-52">
        <img
          src={activePreview}
          alt={`${title} preview`}
          className="h-full w-full object-cover"
        />
      </div>

      {!uploadsEnabled ? (
        <div
          role="status"
          className="rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-xs text-warning-900"
        >
          Image uploads are not configured yet on the server. Add Cloudinary credentials
          in <code className="font-mono">server/.env</code> to enable uploads.
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = e.dataTransfer?.files?.[0];
            if (dropped) handleFile(dropped);
          }}
          className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
            dragging
              ? 'border-primary-600 bg-primary-50'
              : 'border-border-strong bg-surface-muted/50'
          }`}
        >
          <input
            ref={fileInputRef}
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading || !uploadsEnabled}
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) handleFile(selected);
            }}
            className="sr-only"
          />

          <div className="space-y-2">
            <ImageIcon
              className="mx-auto h-6 w-6 text-primary-700"
              aria-hidden="true"
            />
            <p className="text-xs text-ink-muted">
              Drag and drop a JPEG, PNG, or WebP image (max 5 MB), or browse below.
            </p>
            <div className="flex justify-center">
              <label
                htmlFor={inputId}
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-border-strong bg-surface-card px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading ? `Uploading... ${progress}%` : `Choose ${title}`}
              </label>
            </div>
          </div>

          {uploading && (
            <div className="mt-3 h-2 w-full rounded-full bg-surface-muted overflow-hidden">
              <div
                className="h-full bg-primary-700 transition-all"
                style={{ width: `${Math.max(progress, 8)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {localError && (
        <p role="alert" className="text-xs font-medium text-danger-700">
          {localError}
        </p>
      )}

      {imageUrl && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setConfirmOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Remove custom image
          </Button>
        </div>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Remove custom image?"
        message={`Remove custom ${title.toLowerCase()} and revert to the bundled default image?`}
        confirmLabel="Remove image"
        confirmTone="danger"
        loading={deleting}
        onCancel={() => !deleting && setConfirmOpen(false)}
        onConfirm={handleRemove}
      />
    </Card>
  );
};

export default ImageUploaderCard;
