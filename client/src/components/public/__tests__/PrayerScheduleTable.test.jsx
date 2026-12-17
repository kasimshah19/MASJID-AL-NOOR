import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PrayerScheduleTable from '../PrayerScheduleTable.jsx';

const SAMPLE_PRAYERS = [
  { name: 'FAJR', azaanTime: '05:15', jamaatTime: '05:45', order: 1 },
  { name: 'ZUHR', azaanTime: '13:00', jamaatTime: '13:30', order: 2 },
  { name: 'ASR', azaanTime: '16:45', jamaatTime: '17:15', order: 3 },
  { name: 'MAGHRIB', azaanTime: '18:30', jamaatTime: '18:35', order: 4 },
  { name: 'ISHA', azaanTime: '20:00', jamaatTime: '20:30', order: 5 },
  { name: 'JUMMAH', azaanTime: '13:00', jamaatTime: '13:30', order: 6 },
];

describe('PrayerScheduleTable', () => {
  it('renders all 6 prayers, highlights next prayer, and mutes Jummah on non-Friday', () => {
    render(
      <PrayerScheduleTable
        prayers={SAMPLE_PRAYERS}
        nextPrayer={{ name: 'ASR', isTomorrow: false }}
        isFriday={false}
      />
    );

    expect(screen.getAllByText('Fajr').length).toBeGreaterThan(0);
    expect(screen.getAllByText("Jumu'ah").length).toBeGreaterThan(0);
    expect(screen.getAllByText('Next').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Friday only').length).toBeGreaterThan(0);
  });

  it('shows Next (Tomorrow) and removes Friday only badge when isFriday is true', () => {
    render(
      <PrayerScheduleTable
        prayers={SAMPLE_PRAYERS}
        nextPrayer={{ name: 'FAJR', isTomorrow: true }}
        isFriday={true}
      />
    );

    expect(screen.getAllByText('Next (Tomorrow)').length).toBeGreaterThan(0);
    expect(screen.queryByText('Friday only')).not.toBeInTheDocument();
  });
});
