import { Outlet } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext.jsx';
import ScrollToTop from './ScrollToTop.jsx';
import ColdStartBanner from './ColdStartBanner.jsx';

/**
 * Root router wrapper providing scroll restoration, cold-start wake notice, and auth context.
 */
const RootLayout = () => (
  <>
    <ScrollToTop />
    <AuthProvider>
      <Outlet />
    </AuthProvider>
    <ColdStartBanner />
  </>
);

export default RootLayout;
