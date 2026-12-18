import { NavLink } from 'react-router-dom';
import { PERMISSIONS } from '../../config/permissions.js';
import useAuth from '../../hooks/useAuth.js';

const TABS = Object.freeze([
  {
    to: '/dashboard/prayer-times',
    label: 'Timings',
    permission: PERMISSIONS.PRAYERS_UPDATE,
    end: true,
  },
  {
    to: '/dashboard/prayer-times/settings',
    label: 'Settings & Mode',
    permission: PERMISSIONS.PRAYERS_CONFIGURE,
  },
  {
    to: '/dashboard/prayer-times/overrides',
    label: 'Date Overrides',
    permission: PERMISSIONS.PRAYERS_UPDATE,
  },
  {
    to: '/dashboard/prayer-times/calendar',
    label: 'Moon Confirmations',
    permission: PERMISSIONS.CALENDAR_CONFIRM_DATES,
  },
  {
    to: '/dashboard/prayer-times/eid',
    label: 'Eid Timings',
    permission: PERMISSIONS.SPECIAL_TIMINGS_MANAGE,
  },
]);

const PrayerManagementNav = () => {
  const { hasPermission } = useAuth();
  const visible = TABS.filter((tab) => hasPermission(tab.permission));

  if (visible.length <= 1) return null;

  return (
    <nav
      aria-label="Prayer management sections"
      className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface-card p-1.5"
    >
      {visible.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
              isActive
                ? 'bg-primary-700 text-white shadow-xs'
                : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
};

export default PrayerManagementNav;
