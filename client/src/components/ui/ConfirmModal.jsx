import Modal from './Modal.jsx';
import Button from './Button.jsx';

/**
 * Confirmation modal built on native <dialog> Modal with safe-action autofocus.
 * Props: open, title, message, confirmLabel, cancelLabel, confirmTone ('primary'|'danger'),
 * loading, onConfirm, onCancel.
 */
const ConfirmModal = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmTone = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <Modal open={open} title={title} onClose={onCancel} closeDisabled={loading}>
      <div className="space-y-5">
        <p className="text-sm text-ink-muted leading-relaxed">{message}</p>

        <div className="flex justify-end gap-3">
          <Button
            variant="outline"
            size="sm"
            autoFocus
            disabled={loading}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={confirmTone === 'danger' ? 'danger' : 'primary'}
            size="sm"
            loading={loading}
            onClick={onConfirm}
          >
            {loading ? 'Processing...' : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmModal;
