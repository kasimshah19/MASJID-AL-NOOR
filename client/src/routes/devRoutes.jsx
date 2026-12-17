import { lazyRoute } from './SuspenseRoute.jsx';

/**
 * Development-only routes. Evaluated as [] in production builds so Vite excludes dev chunks.
 */
export const devRoutes = import.meta.env.DEV
  ? [
      {
        path: '/dev/status',
        element: lazyRoute(() => import('../pages/dev/SystemCheck.jsx')),
      },
      {
        path: '/dev/auth',
        element: lazyRoute(() => import('../pages/dev/AuthCheck.jsx')),
      },
      {
        path: '/dev/rbac',
        element: lazyRoute(() => import('../pages/dev/RbacCheck.jsx')),
      },
      {
        path: '/dev/ui',
        element: lazyRoute(() => import('../pages/dev/UiGallery.jsx')),
      },
      {
        path: '/dev/routes',
        element: lazyRoute(() => import('../pages/dev/RouteSheet.jsx')),
      },
    ]
  : [];
