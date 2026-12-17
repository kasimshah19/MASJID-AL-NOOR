import { Suspense, lazy } from 'react';
import Spinner from '../components/ui/Spinner.jsx';

/**
 * Creates a lazy-loaded Suspense element for a route module.
 */
export const lazyRoute = (importFn) => {
  const LazyComponent = lazy(importFn);
  return (
    <Suspense
      fallback={
        <div className="min-h-[100svh] flex items-center justify-center p-8">
          <Spinner label="Loading page..." />
        </div>
      }
    >
      <LazyComponent />
    </Suspense>
  );
};
