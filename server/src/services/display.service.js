import Announcement from '../models/Announcement.js';
import MasjidSettings from '../models/MasjidSettings.js';
import { getAllPrayerTimes, getScheduleForDate } from './prayerTimes.service.js';

const buildExcerpt = (content = '', maxLen = 160) => {
  const clean = String(content).replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3).trimEnd()}...`;
};

/**
 * Single lightweight payload for the /tv Masjid digital signage display.
 * Contains strictly public fields (no emails, no user IDs, soft-deleted announcements excluded).
 */
export const getTvDisplayPayload = async () => {
  const [prayerOverview, todaySchedule, masjidSettings, rawAnnouncements] =
    await Promise.all([
      getAllPrayerTimes(),
      getScheduleForDate(null),
      MasjidSettings.getSettings(),
      Announcement.find({})
        .sort({ isPinned: -1, createdAt: -1 })
        .limit(5)
        .select('title content category isPinned eventDate createdAt')
        .lean(),
    ]);

  const announcements = rawAnnouncements.map((a) => ({
    _id: a._id,
    title: a.title,
    excerpt: buildExcerpt(a.content),
    category: a.category,
    isPinned: Boolean(a.isPinned),
    eventDate: a.eventDate || null,
    createdAt: a.createdAt,
  }));

  const ramadanBlock =
    prayerOverview.ramadan?.active || prayerOverview.ramadan?.withinWindow
      ? prayerOverview.ramadan
      : null;

  return {
    serverTime: prayerOverview.serverTime,
    timeZone: prayerOverview.timeZone,
    masjid: {
      name: masjidSettings.name,
      arabicName: masjidSettings.arabicName,
      tagline: masjidSettings.tagline || '',
    },
    today: todaySchedule,
    nextPrayer: prayerOverview.nextPrayer,
    hijri: prayerOverview.hijri,
    notices: prayerOverview.notices,
    announcements,
    ramadan: ramadanBlock,
    eid: prayerOverview.specialToday || null,
    calculationInfo: prayerOverview.calculationInfo,
  };
};
