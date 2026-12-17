import { PRAYERS } from '../../config/permissions.js';
import { getPrayerLabel } from '../../utils/prayerLabels.js';
import { formatTime12h } from '../../utils/formatTime.js';
import Badge from '../ui/Badge.jsx';
import Card from '../ui/Card.jsx';
import ResponsiveTable from '../ui/ResponsiveTable.jsx';

/**
 * Reusable prayer schedule display (table on md+, cards on mobile).
 * Highlights the next prayer row and mutes Jummah on non-Fridays.
 */
const PrayerScheduleTable = ({ prayers = [], nextPrayer = null, isFriday = false }) => {
  const renderPrayerCell = (prayer) => {
    const { label, arabic } = getPrayerLabel(prayer.name);
    const isNext = nextPrayer?.name === prayer.name;
    const isJummahMuted = prayer.name === PRAYERS.JUMMAH && !isFriday;

    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className={isJummahMuted ? 'text-ink-muted' : 'text-ink'}>
          {label}
        </span>
        {arabic && (
          <span
            className={`font-arabic text-base ${
              isJummahMuted ? 'text-ink-muted' : 'text-primary-800'
            }`}
            dir="rtl"
            lang="ar"
          >
            {arabic}
          </span>
        )}
        {isNext && (
          <Badge variant="primary">
            {nextPrayer.isTomorrow ? 'Next (Tomorrow)' : 'Next'}
          </Badge>
        )}
        {isJummahMuted && <Badge variant="neutral">Friday only</Badge>}
      </div>
    );
  };

  const columns = [
    {
      key: 'name',
      header: 'Prayer',
      render: renderPrayerCell,
    },
    {
      key: 'azaanTime',
      header: 'Azaan',
      className: 'whitespace-nowrap',
      render: (prayer) => formatTime12h(prayer.azaanTime),
    },
    {
      key: 'jamaatTime',
      header: 'Jamaat',
      className: 'whitespace-nowrap font-semibold',
      render: (prayer) => formatTime12h(prayer.jamaatTime),
    },
  ];

  return (
    <ResponsiveTable
      caption="Daily prayer Azaan and Jamaat schedule"
      columns={columns}
      data={prayers}
      rowKey={(row) => row._id || row.name}
      rowClassName={(row) => {
        if (nextPrayer?.name === row.name) {
          return 'bg-primary-50 font-semibold text-primary-950';
        }
        if (row.name === PRAYERS.JUMMAH && !isFriday) {
          return 'bg-surface-muted/60 text-ink-muted';
        }
        return 'bg-surface-card text-ink';
      }}
      renderMobileCard={(prayer) => {
        const isNext = nextPrayer?.name === prayer.name;
        const isJummahMuted = prayer.name === PRAYERS.JUMMAH && !isFriday;

        return (
          <Card
            padding="sm"
            className={`space-y-2 ${
              isNext
                ? 'border-primary-300 bg-primary-50/70'
                : isJummahMuted
                ? 'bg-surface-muted/70 text-ink-muted'
                : ''
            }`}
          >
            <div className="font-semibold">{renderPrayerCell(prayer)}</div>
            <div className="grid grid-cols-2 gap-3 pt-1 text-sm">
              <div>
                <p className="text-xs text-ink-muted">Azaan</p>
                <p className="font-medium text-ink">
                  {formatTime12h(prayer.azaanTime)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Jamaat</p>
                <p className="font-semibold text-primary-900">
                  {formatTime12h(prayer.jamaatTime)}
                </p>
              </div>
            </div>
          </Card>
        );
      }}
    />
  );
};

export default PrayerScheduleTable;
