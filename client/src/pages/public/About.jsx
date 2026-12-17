import { useCallback } from 'react';
import { getSettings } from '../../api/settings.api.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import GoogleMapCard from '../../components/public/GoogleMapCard.jsx';

const About = () => {
  useDocumentTitle('About');

  const fetcher = useCallback(({ signal }) => getSettings({ signal }), []);
  const { data: settings, loading, error, refetch } = useFetch(fetcher, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="About Masjid Al-Noor"
        description="Community overview, mission, and location details."
      />

      {loading ? (
        <Card>
          <Spinner label="Loading masjid information..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-4">
            <div>
              <p
                className="font-arabic text-2xl font-bold text-primary-800"
                dir="rtl"
                lang="ar"
              >
                {settings?.arabicName}
              </p>
              <h2 className="text-xl font-bold text-ink">{settings?.name}</h2>
              {settings?.tagline && (
                <p className="text-sm text-primary-700 font-medium">{settings.tagline}</p>
              )}
            </div>

            <p className="text-sm text-ink-muted leading-relaxed">
              {settings?.welcomeMessage}
            </p>

            <dl className="space-y-2 pt-2 border-t border-border text-sm">
              <div>
                <dt className="font-semibold text-ink">Address</dt>
                <dd className="text-ink-muted">{settings?.address || 'Not set'}</dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">Phone</dt>
                <dd className="text-ink-muted">{settings?.phone || 'Not set'}</dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">Email</dt>
                <dd className="text-ink-muted">{settings?.email || 'Not set'}</dd>
              </div>
            </dl>
          </Card>

          <GoogleMapCard
            title="Location Map"
            iframeTitle="Masjid Al-Noor Location Map"
            googleMapsUrl={settings?.googleMapsUrl}
          />
        </div>
      )}
    </div>
  );
};

export default About;
