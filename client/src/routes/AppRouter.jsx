import { Route, Routes } from 'react-router-dom';
import { ROLES, ROLE_VALUES } from '../config/permissions.js';

import PublicLayout from '../layouts/PublicLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';

import ProtectedRoute from './ProtectedRoute.jsx';
import GuestRoute from './GuestRoute.jsx';
import RoleRoute from './RoleRoute.jsx';

import Home from '../pages/public/Home.jsx';
import PrayerTimes from '../pages/public/PrayerTimes.jsx';
import Announcements from '../pages/public/Announcements.jsx';
import About from '../pages/public/About.jsx';
import Contact from '../pages/public/Contact.jsx';

import Login from '../pages/auth/Login.jsx';
import Register from '../pages/auth/Register.jsx';

import AdminDashboard from '../pages/dashboard/admin/AdminDashboard.jsx';
import AdminUsers from '../pages/dashboard/admin/AdminUsers.jsx';
import ImamDashboard from '../pages/dashboard/imam/ImamDashboard.jsx';
import MemberDashboard from '../pages/dashboard/member/MemberDashboard.jsx';
import DashboardPrayerTimes from '../pages/dashboard/DashboardPrayerTimes.jsx';
import DashboardAnnouncements from '../pages/dashboard/DashboardAnnouncements.jsx';
import DashboardSettings from '../pages/dashboard/DashboardSettings.jsx';

import NotFound from '../pages/NotFound.jsx';
import SystemCheck from '../pages/dev/SystemCheck.jsx';
import AuthCheck from '../pages/dev/AuthCheck.jsx';
import RbacCheck from '../pages/dev/RbacCheck.jsx';

/**
 * Central application router configuration with authentication and role guards.
 */
const AppRouter = () => {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/prayer-times" element={<PrayerTimes />} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        {import.meta.env.DEV && (
          <>
            <Route path="/dev/status" element={<SystemCheck />} />
            <Route path="/dev/auth" element={<AuthCheck />} />
            <Route path="/dev/rbac" element={<RbacCheck />} />
          </>
        )}
      </Route>

      <Route element={<GuestRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route element={<RoleRoute allowedRoles={[ROLES.ADMIN]} />}>
            <Route path="admin" element={<AdminDashboard />} />
            <Route path="admin/users" element={<AdminUsers />} />
            <Route path="settings" element={<DashboardSettings />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={[ROLES.IMAM, ROLES.ADMIN]} />}>
            <Route path="imam" element={<ImamDashboard />} />
            <Route path="prayer-times" element={<DashboardPrayerTimes />} />
            <Route path="announcements" element={<DashboardAnnouncements />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={ROLE_VALUES} />}>
            <Route path="member" element={<MemberDashboard />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default AppRouter;
