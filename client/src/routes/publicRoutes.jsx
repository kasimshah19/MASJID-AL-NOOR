import PublicLayout from '../layouts/PublicLayout.jsx';
import { lazyRoute } from './SuspenseRoute.jsx';

/**
 * Public routes rendered inside PublicLayout.
 */
export const createPublicRoutes = (extraChildren = []) => [
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: lazyRoute(() => import('../pages/public/Home.jsx')) },
      {
        path: '/prayer-times',
        element: lazyRoute(() => import('../pages/public/PrayerTimes.jsx')),
      },
      {
        path: '/announcements',
        element: lazyRoute(() => import('../pages/public/Announcements.jsx')),
      },
      {
        path: '/announcements/:id',
        element: lazyRoute(() => import('../pages/public/AnnouncementDetail.jsx')),
      },
      { path: '/about', element: lazyRoute(() => import('../pages/public/About.jsx')) },
      { path: '/contact', element: lazyRoute(() => import('../pages/public/Contact.jsx')) },
      ...extraChildren,
      { path: '*', element: lazyRoute(() => import('../pages/NotFound.jsx')) },
    ],
  },
];
