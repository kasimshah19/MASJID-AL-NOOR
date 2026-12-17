import GuestRoute from './GuestRoute.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import { lazyRoute } from './SuspenseRoute.jsx';

/**
 * Guest-only authentication routes.
 */
export const authRoutes = [
  {
    element: <GuestRoute />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: lazyRoute(() => import('../pages/auth/Login.jsx')) },
          {
            path: '/register',
            element: lazyRoute(() => import('../pages/auth/Register.jsx')),
          },
        ],
      },
    ],
  },
];
