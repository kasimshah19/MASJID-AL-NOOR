import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';

const DashboardPrayerTimes = () => {
  useDocumentTitle('Manage Prayer Times');

  return (
    <div className="space-y-4">
      <PageHeader title="Manage Prayer Times" description="Coming in Phase 5." />
      <Card>
        <p className="text-sm text-ink-muted">
          Prayer schedule editing tools will be implemented in Phase 5.
        </p>
      </Card>
    </div>
  );
};

export default DashboardPrayerTimes;
