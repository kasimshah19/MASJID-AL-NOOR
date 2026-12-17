import { useCallback } from 'react';
import { getSettings } from '../../api/settings.api.js';
import useFetch from '../../hooks/useFetch.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';
import GoogleMapCard from '../../components/public/GoogleMapCard.jsx';

const Contact = () => {
  useDocumentTitle('Contact');

  const fetcher = useCallback(({ signal }) => getSettings({ signal }), []);
  const { data: settings, loading, error, refetch } = useFetch(fetcher, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contact Us"
        description={`Reach out to ${settings?.name || 'MASJID AL-NOOR'} for inquiries and community support.`}
      />

      {loading ? (
        <Card>
          <Spinner label="Loading contact details..." />
        </Card>
      ) : error ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-lg font-bold text-ink">Contact Information</h2>
            <dl className="space-y-3 text-sm">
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
                <dd className="text-ink-muted">
                  {settings?.email ? (
                    <a
                      href={`mailto:${settings.email}`}
                      className="text-primary-700 hover:underline"
                    >
                      {settings.email}
                    </a>
                  ) : (
                    'Not set'
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          <GoogleMapCard
            title="Directions"
            iframeTitle="Masjid Al-Noor Directions Map"
            googleMapsUrl={settings?.googleMapsUrl}
            fallbackMessage="Map embed fallback: placeholder link configured."
          />
        </div>
      )}
    </div>
  );
};

export default Contact;
