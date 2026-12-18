import PublicLayout from '../layouts/PublicLayout.jsx';
import Home from '../pages/public/Home.jsx';
import { lazyRoute } from './SuspenseRoute.jsx';

/**
 * Public routes rendered inside PublicLayout.
 * Home loads eagerly for instant first-paint & optimal mobile LCP; secondary pages stay lazy-loaded.
 */
export const createPublicRoutes = (extraChildren = []) => [
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <Home /> },
      {
        path: '/prayer-times',
        element: lazyRoute(() => import('../pages/public/PrayerTimes.jsx')),
      },
      {
        path: '/ramadan',
        element: lazyRoute(() => import('../pages/public/Ramadan.jsx')),
      },
      {
        path: '/hijri-calendar',
        element: lazyRoute(() => import('../pages/public/HijriCalendar.jsx')),
      },
      {
        path: '/qibla',
        element: lazyRoute(() => import('../pages/public/Qibla.jsx')),
      },
      {
        path: '/zakat',
        element: lazyRoute(() => import('../pages/public/Zakat.jsx')),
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
