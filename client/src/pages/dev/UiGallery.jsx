import { useState } from 'react';
import { ROLES } from '../../config/permissions.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import PasswordInput from '../../components/ui/PasswordInput.jsx';
import Select from '../../components/ui/Select.jsx';
import Textarea from '../../components/ui/Textarea.jsx';
import FormField from '../../components/ui/FormField.jsx';
import Badge from '../../components/ui/Badge.jsx';
import RoleBadge from '../../components/ui/RoleBadge.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import ConfirmModal from '../../components/ui/ConfirmModal.jsx';
import Toast from '../../components/ui/Toast.jsx';

/**
 * Development-only component gallery showcasing all design-system primitives.
 */
const UiGallery = () => {
  useDocumentTitle('Dev UI Gallery');
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [page, setPage] = useState(2);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dev UI Component Gallery"
        description="Reference gallery of design-system primitives and semantic tokens (dev only)."
      />

      <Card className="space-y-4">
        <h2 className="text-base font-bold text-ink">Buttons</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <Button to="/" variant="outline" size="sm">
            As Router Link
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-base font-bold text-ink">Badges &amp; RoleBadges</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">Neutral</Badge>
          <Badge variant="primary">Primary</Badge>
          <Badge variant="accent">Accent</Badge>
          <Badge variant="success">Success</Badge>
          <Badge variant="warning">Warning</Badge>
          <Badge variant="danger">Danger</Badge>
          <Badge variant="info">Info</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RoleBadge role={ROLES.ADMIN} />
          <RoleBadge role={ROLES.IMAM} />
          <RoleBadge role={ROLES.MEMBER} />
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-base font-bold text-ink">Form Controls</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="gallery-input" label="Text Input" hint="Helper hint text" required>
            <Input placeholder="Enter text..." />
          </FormField>
          <FormField
            id="gallery-input-error"
            label="Input with Error"
            error="This field has a validation error"
          >
            <Input defaultValue="bad-input" />
          </FormField>
          <FormField id="gallery-password" label="Password Input">
            <PasswordInput defaultValue="Secret123" />
          </FormField>
          <FormField id="gallery-select" label="Select">
            <Select defaultValue="OPT1">
              <option value="OPT1">Option 1</option>
              <option value="OPT2">Option 2</option>
            </Select>
          </FormField>
        </div>
        <FormField id="gallery-textarea" label="Textarea">
          <Textarea placeholder="Announcement details..." />
        </FormField>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-base font-bold text-ink">States, Modals &amp; Toasts</h2>
        <div className="flex flex-wrap gap-3">
          <Button
            size="sm"
            onClick={() =>
              setToast({ tone: 'success', message: 'Settings saved successfully.' })
            }
          >
            Show Success Toast
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() =>
              setToast({ tone: 'error', message: 'Action rejected by server.' })
            }
          >
            Show Error Toast
          </Button>
          <Button variant="outline" size="sm" onClick={() => setModalOpen(true)}>
            Open ConfirmModal
          </Button>
        </div>

        <Spinner label="Loading example..." />
        <Skeleton lines={3} />
        <EmptyState title="Empty state example" description="No records match your filter." />
        <ErrorMessage
          error={{ message: 'Sample error state', errors: [{ field: 'email', message: 'Invalid format' }] }}
          onRetry={() => setToast({ tone: 'success', message: 'Retry clicked!' })}
        />
        <Pagination page={page} totalPages={5} total={48} onPageChange={setPage} />
      </Card>

      <ConfirmModal
        open={modalOpen}
        title="Sample Confirmation"
        message="This modal uses the native <dialog> element with focus trapping and Esc close."
        onCancel={() => setModalOpen(false)}
        onConfirm={() => {
          setModalOpen(false);
          setToast({ tone: 'success', message: 'Modal confirmed!' });
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default UiGallery;
