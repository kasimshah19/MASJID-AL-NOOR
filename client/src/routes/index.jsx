import { createBrowserRouter } from 'react-router-dom';
import RootLayout from '../components/common/RootLayout.jsx';
import RouteErrorBoundary from '../components/common/RouteErrorBoundary.jsx';
import TvLayout from '../layouts/TvLayout.jsx';
import { lazyRoute } from './SuspenseRoute.jsx';
import { createPublicRoutes } from './publicRoutes.jsx';
import { authRoutes } from './authRoutes.jsx';
import { dashboardRoutes } from './dashboardRoutes.jsx';
import { devRoutes } from './devRoutes.jsx';

export const routeConfig = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        element: <TvLayout />,
        children: [
          {
            path: '/tv',
            element: lazyRoute(() => import('../pages/public/MasjidTv.jsx')),
          },
        ],
      },
      ...createPublicRoutes(devRoutes),
      ...authRoutes,
      ...dashboardRoutes,
    ],
  },
];

const router = createBrowserRouter(routeConfig);

export default router;
