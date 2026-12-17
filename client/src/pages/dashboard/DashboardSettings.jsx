import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';

const DashboardSettings = () => {
  useDocumentTitle('Masjid Settings');

  return (
    <div className="space-y-4">
      <PageHeader title="Masjid Settings" description="Coming in Phase 7." />
      <Card>
        <p className="text-sm text-ink-muted">
          Masjid contact, tagline, and map settings will be implemented in Phase 7.
        </p>
      </Card>
    </div>
  );
};

export default DashboardSettings;
