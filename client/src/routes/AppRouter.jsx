import { Route, Routes } from 'react-router-dom';

import PublicLayout from '../layouts/PublicLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';

import ProtectedRoute from './ProtectedRoute.jsx';
import GuestRoute from './GuestRoute.jsx';

import Home from '../pages/public/Home.jsx';
import PrayerTimes from '../pages/public/PrayerTimes.jsx';
import Announcements from '../pages/public/Announcements.jsx';
import About from '../pages/public/About.jsx';
import Contact from '../pages/public/Contact.jsx';

import Login from '../pages/auth/Login.jsx';
import Register from '../pages/auth/Register.jsx';

import AdminDashboard from '../pages/dashboard/admin/AdminDashboard.jsx';
import ImamDashboard from '../pages/dashboard/imam/ImamDashboard.jsx';
import MemberDashboard from '../pages/dashboard/member/MemberDashboard.jsx';

import SystemCheck from '../pages/dev/SystemCheck.jsx';
import AuthCheck from '../pages/dev/AuthCheck.jsx';

/**
 * Central application router configuration.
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
          </>
        )}
      </Route>

      <Route element={<GuestRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
      </Route>

      {/* Phase 3 will enforce role-specific authorization on each dashboard route */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route path="admin" element={<AdminDashboard />} />
          <Route path="imam" element={<ImamDashboard />} />
          <Route path="member" element={<MemberDashboard />} />
        </Route>
      </Route>
    </Routes>
  );
};

export default AppRouter;
