import { Outlet } from 'react-router-dom';

/**
 * Minimal full-viewport layout for the /tv Masjid digital signage view.
 * Intentionally omits PublicLayout navbar/footer and dashboard bundles.
 */
const TvLayout = () => (
  <div className="min-h-dvh w-full overflow-hidden">
    <Outlet />
  </div>
);

export default TvLayout;
