import { createBrowserRouter } from 'react-router-dom';
import RootLayout from '../components/common/RootLayout.jsx';
import RouteErrorBoundary from '../components/common/RouteErrorBoundary.jsx';
import { createPublicRoutes } from './publicRoutes.jsx';
import { authRoutes } from './authRoutes.jsx';
import { dashboardRoutes } from './dashboardRoutes.jsx';
import { devRoutes } from './devRoutes.jsx';

export const routeConfig = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      ...createPublicRoutes(devRoutes),
      ...authRoutes,
      ...dashboardRoutes,
    ],
  },
];

const router = createBrowserRouter(routeConfig);

export default router;
