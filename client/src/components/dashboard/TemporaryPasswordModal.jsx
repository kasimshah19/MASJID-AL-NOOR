import { useState } from 'react';
import { Check, Copy, ShieldAlert } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';

const TemporaryPasswordContent = ({ userEmail, password, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  const handleCopy = async () => {
    if (!password) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(password);
      }
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      {userEmail && (
        <p className="text-sm text-ink-muted">
          Account: <span className="font-semibold text-ink">{userEmail}</span>
        </p>
      )}

      <div className="rounded-xl border border-warning-200 bg-warning-50 p-3 flex items-start gap-2.5 text-xs text-warning-900">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          This is shown only once. Share it securely and ask the user to change it after first
          login.
        </span>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-border-strong bg-surface-muted p-3">
        <code
          data-testid="temporary-password-value"
          className="flex-1 font-mono text-base font-bold tracking-wide text-ink select-all break-all"
        >
          {password}
        </code>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopy}
          className="shrink-0"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-primary-700" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy
            </>
          )}
        </Button>
      </div>

      <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer select-none">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
          className="h-4 w-4 rounded border-border-strong text-primary-700 focus:ring-primary-600"
        />
        <span>I have copied it</span>
      </label>

      <div className="flex justify-end pt-1">
        <Button type="button" disabled={!acknowledged} onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
};

/**
 * Displays a one-time temporary password with clipboard copy and explicit acknowledgment
 * before closing. Password state must be cleared by parent upon close.
 */
const TemporaryPasswordModal = ({
  open,
  title = 'Temporary Password',
  userEmail,
  password,
  onClose,
}) => {
  return (
    <Modal open={open} title={title} closeDisabled>
      <TemporaryPasswordContent
        key={`${open}-${password}`}
        userEmail={userEmail}
        password={password}
        onClose={onClose}
      />
    </Modal>
  );
};

export default TemporaryPasswordModal;
