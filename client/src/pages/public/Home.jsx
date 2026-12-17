import { useEffect, useState } from 'react';
import api from '../../api/axios.js';

/**
 * Public Home placeholder page.
 * Displays bilingual branding with Tailwind CSS and checks backend /api/health.
 */
const Home = () => {
  const [apiStatus, setApiStatus] = useState('checking');

  useEffect(() => {
    let isMounted = true;

    const checkHealth = async () => {
      try {
        const { data } = await api.get('/health');
        if (isMounted) {
          setApiStatus(data?.success ? 'connected' : 'disconnected');
        }
      } catch {
        if (isMounted) {
          setApiStatus('disconnected');
        }
      }
    };

    checkHealth();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <section className="rounded-2xl bg-white p-8 shadow-sm border border-emerald-100 text-center space-y-6">
      <div className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">
          Home - MASJID AL-NOOR
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">
          MASJID AL-NOOR
        </h1>
        <p className="text-3xl font-semibold text-emerald-800" dir="rtl" lang="ar">
          مسجد النور
        </p>
      </div>

      <p className="text-slate-600 max-w-xl mx-auto">
        Masjid Management &amp; Information System — Phase 0 Project Setup.
      </p>

      <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium border bg-slate-50 border-slate-200">
        <span
          className={`h-2.5 w-2.5 rounded-full ${
            apiStatus === 'connected'
              ? 'bg-emerald-500'
              : apiStatus === 'disconnected'
              ? 'bg-rose-500'
              : 'bg-amber-400 animate-pulse'
          }`}
        />
        <span>
          {apiStatus === 'connected'
            ? 'API Connected'
            : apiStatus === 'disconnected'
            ? 'API Not Connected'
            : 'Checking API...'}
        </span>
      </div>
    </section>
  );
};

export default Home;
