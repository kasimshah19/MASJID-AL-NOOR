import { Outlet } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext.jsx';
import ScrollToTop from './ScrollToTop.jsx';

/**
 * Root router wrapper providing scroll restoration and auth context.
 */
const RootLayout = () => (
  <>
    <ScrollToTop />
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  </>
);

export default RootLayout;
