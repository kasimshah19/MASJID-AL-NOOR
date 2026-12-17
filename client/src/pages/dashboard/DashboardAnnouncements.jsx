import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';

const DashboardAnnouncements = () => {
  useDocumentTitle('Manage Announcements');

  return (
    <div className="space-y-4">
      <PageHeader title="Manage Announcements" description="Coming in Phase 6." />
      <Card>
        <p className="text-sm text-ink-muted">
          Announcement creation and moderation tools will be implemented in Phase 6.
        </p>
      </Card>
    </div>
  );
};

export default DashboardAnnouncements;
