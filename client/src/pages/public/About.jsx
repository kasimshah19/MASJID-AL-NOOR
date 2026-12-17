import { useCallback } from 'react';
import { getSettings } from '../../api/settings.api.js';
import useFetch from '../../hooks/useFetch.js';
import Card from '../../components/ui/Card.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import ErrorMessage from '../../components/ui/ErrorMessage.jsx';

const isEmbeddableMapUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  return url.includes('/maps/embed') || url.includes('output=embed');
};

const About = () => {
  const fetcher = useCallback(({ signal }) => getSettings({ signal }), []);
  const { data: settings, loading, error, refetch } = useFetch(fetcher, []);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">About Masjid Al-Noor</h1>
        <p className="text-sm text-slate-600">
          Community overview, mission, and location details.
        </p>
      </div>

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
              <p className="font-arabic text-2xl font-bold text-emerald-800" dir="rtl" lang="ar">
                {settings?.arabicName}
              </p>
              <h2 className="text-xl font-bold text-slate-900">{settings?.name}</h2>
              {settings?.tagline && (
                <p className="text-sm text-emerald-700 font-medium">{settings.tagline}</p>
              )}
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {settings?.welcomeMessage}
            </p>

            <dl className="space-y-2 pt-2 border-t border-slate-100 text-sm">
              <div>
                <dt className="font-semibold text-slate-900">Address</dt>
                <dd className="text-slate-600">{settings?.address || 'Not set'}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900">Phone</dt>
                <dd className="text-slate-600">{settings?.phone || 'Not set'}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900">Email</dt>
                <dd className="text-slate-600">{settings?.email || 'Not set'}</dd>
              </div>
            </dl>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Location Map</h2>
            {isEmbeddableMapUrl(settings?.googleMapsUrl) ? (
              <iframe
                title="Masjid Al-Noor Location Map"
                src={settings.googleMapsUrl}
                className="w-full h-64 rounded-xl border border-slate-200"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  Interactive map preview will appear once an embedded Google Maps URL is
                  configured.
                </p>
                {settings?.googleMapsUrl && (
                  <a
                    href={settings.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Open in Google Maps
                  </a>
                )}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

export default About;
