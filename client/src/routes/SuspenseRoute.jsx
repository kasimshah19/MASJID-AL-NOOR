import { Suspense, lazy } from 'react';
import Spinner from '../components/ui/Spinner.jsx';

/**
 * Creates a lazy-loaded Suspense element for a route module.
 */
export const lazyRoute = (importFn) => {
  const LazyComponent = lazy(importFn);
  return (
    <Suspense fallback={<Spinner label="Loading page..." />}>
      <LazyComponent />
    </Suspense>
  );
};
