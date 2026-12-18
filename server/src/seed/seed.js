import mongoose from 'mongoose';
import env from '../config/env.js';
import connectDB from '../config/db.js';
import {
  ANNOUNCEMENT_CATEGORIES_MAP,
  PRAYERS,
  ROLES,
} from '../config/constants.js';
import User from '../models/User.js';
import PrayerTime from '../models/PrayerTime.js';
import Announcement from '../models/Announcement.js';
import MasjidSettings from '../models/MasjidSettings.js';
import { syncRbac } from '../services/rbac.service.js';

// Sample placeholder prayer times — Imam/Admin will update these in later phases
const DEFAULT_PRAYER_TIMES = [
  { name: PRAYERS.FAJR, azaanTime: '05:15', jamaatTime: '05:45', order: 1 },
  { name: PRAYERS.ZUHR, azaanTime: '13:00', jamaatTime: '13:30', order: 2 },
  { name: PRAYERS.ASR, azaanTime: '16:45', jamaatTime: '17:15', order: 3 },
  // Sunset-based placeholder time
  { name: PRAYERS.MAGHRIB, azaanTime: '18:30', jamaatTime: '18:35', order: 4 },
  { name: PRAYERS.ISHA, azaanTime: '20:00', jamaatTime: '20:30', order: 5 },
  { name: PRAYERS.JUMMAH, azaanTime: '13:00', jamaatTime: '13:30', order: 6 },
];

const buildDefaultSettings = (adminId) => ({
  name: 'MASJID AL-NOOR',
  arabicName: 'مسجد النور',
  tagline: 'House of Light',
  welcomeMessage:
    'Welcome to Masjid Al-Noor, a peaceful place of prayer, learning, and community connection. We invite you and your family to join us for daily salah and community programs.',
  // Placeholder contact and descriptive fields to be edited by Admin later
  aboutText:
    '[Placeholder] Masjid Al-Noor serves the local congregation as a welcoming house of worship, learning, and quiet reflection. Update this overview anytime from Admin > Masjid Settings.',
  openingNote: '[Placeholder] Open daily for all five congregational prayers and Jumuah.',
  address: '[Placeholder] 123 Noor Road, Community District — Edit in Admin Settings',
  phone: '+91 00000 00000',
  email: 'info@masjidalnoor.com',
  whatsappNumber: '',
  googleMapsUrl: 'https://maps.google.com/?q=Masjid+Al-Noor',
  facebookUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  heroImageUrl: '',
  photoUrl: '',
  updatedBy: adminId,
});

const buildSampleAnnouncements = (adminId) => {
  const upcomingProgramDate = new Date();
  upcomingProgramDate.setDate(upcomingProgramDate.getDate() + 7);
  upcomingProgramDate.setHours(19, 30, 0, 0);

  return [
    {
      title: 'Jumuah Khutbah & Prayer Schedule',
      content:
        'Assalamu Alaikum. Please arrive early for Jumuah Salah this Friday. The Arabic Khutbah begins promptly at 1:15 PM followed by Jamaat at 1:30 PM. Kindly maintain silence during the Khutbah and park considerately.',
      category: ANNOUNCEMENT_CATEGORIES_MAP.NOTICE,
      isPinned: true,
      author: adminId,
    },
    {
      title: 'Weekly Tafsir & Youth Halaqa',
      content:
        'Join our Imam after Maghrib next week for an interactive Tafsir session and youth mentorship gathering. Light refreshments will be served following Isha prayer. All brothers, sisters, and families are welcome.',
      category: ANNOUNCEMENT_CATEGORIES_MAP.PROGRAM,
      isPinned: false,
      eventDate: upcomingProgramDate,
      author: adminId,
    },
    {
      title: 'Masjid Al-Noor Portal Launched',
      content:
        'Alhamdulillah, the new Masjid Al-Noor information portal is being prepared to share verified prayer timings, community announcements, and upcoming educational programs with the congregation.',
      category: ANNOUNCEMENT_CATEGORIES_MAP.UPDATE,
      isPinned: false,
      author: adminId,
    },
  ];
};

const runSeed = async () => {
  const isReset = process.argv.includes('--reset');
  const { name, email, password } = env.seedAdmin;

  if (!name || !email || !password) {
    console.error(
      'Missing SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, or SEED_ADMIN_PASSWORD in server/.env'
    );
    process.exit(1);
  }

  // Production safety guards: refuse weak default admin password or accidental reset
  if (env.isProd) {
    if (password === 'ChangeMe@123' || password.length < 12) {
      console.error(
        'Refusing to run seed in production with weak SEED_ADMIN_PASSWORD (must be >= 12 chars and not ChangeMe@123)'
      );
      process.exit(1);
    }
    if (isReset && !env.confirmReset) {
      console.error(
        'Refusing to run seed:reset in production without CONFIRM_RESET=yes'
      );
      process.exit(1);
    }
  }

  await connectDB();

  const roleSummary = await syncRbac();

  const summary = {
    roles: roleSummary,
    admin: { created: 0, skipped: 0 },
    settings: { created: 0, skipped: 0 },
    prayerTimes: { created: 0, skipped: 0 },
    announcements: { created: 0, skipped: 0 },
  };

  if (isReset) {
    // Never delete User or AuditLog records on reset; purge sample announcements cleanly
    await Promise.all([
      PrayerTime.deleteMany({}),
      Announcement.collection.deleteMany({}),
      MasjidSettings.deleteMany({}),
    ]);
    console.log('Reset complete: cleared PrayerTime, Announcement, and MasjidSettings (Users preserved).');
  }

  // 1. Seed initial Admin user (idempotent)
  let adminUser = await User.findOne({ email: email.toLowerCase() });
  if (!adminUser) {
    adminUser = await User.create({
      name,
      email,
      password,
      roles: [ROLES.ADMIN, ROLES.MEMBER],
    });
    summary.admin.created = 1;
  } else {
    summary.admin.skipped = 1;
  }

  // 2. Seed singleton MasjidSettings (idempotent; backfill missing Phase 7 placeholders without overwriting admin edits)
  const existingSettings = await MasjidSettings.findOne();
  if (!existingSettings) {
    await MasjidSettings.create(buildDefaultSettings(adminUser._id));
    summary.settings.created = 1;
  } else {
    const defaults = buildDefaultSettings(adminUser._id);
    let patched = false;
    for (const key of ['aboutText', 'openingNote']) {
      if (existingSettings[key] === undefined || existingSettings[key] === '') {
        existingSettings[key] = defaults[key];
        patched = true;
      }
    }
    if (patched) {
      await existingSettings.save();
    }
    summary.settings.skipped = 1;
  }

  // 3. Seed 6 PrayerTime records (idempotent)
  for (const prayer of DEFAULT_PRAYER_TIMES) {
    const exists = await PrayerTime.findOne({ name: prayer.name });
    if (!exists) {
      await PrayerTime.create({ ...prayer, updatedBy: adminUser._id });
      summary.prayerTimes.created += 1;
    } else {
      summary.prayerTimes.skipped += 1;
    }
  }

  // 4. Seed 3 sample Announcements only if collection is empty
  const announcementCount = await Announcement.countDocuments();
  if (announcementCount === 0) {
    await Announcement.insertMany(buildSampleAnnouncements(adminUser._id));
    summary.announcements.created = 3;
  } else {
    summary.announcements.skipped = announcementCount;
  }

  console.log('\n=== MASJID AL-NOOR Seed Summary ===');
  console.log(`Roles         : ${summary.roles.created} created, ${summary.roles.updated} updated, ${summary.roles.unchanged} unchanged`);
  console.log(`Admin User    : ${summary.admin.created} created, ${summary.admin.skipped} skipped`);
  console.log(`MasjidSettings: ${summary.settings.created} created, ${summary.settings.skipped} skipped`);
  console.log(`PrayerTimes   : ${summary.prayerTimes.created} created, ${summary.prayerTimes.skipped} skipped`);
  console.log(`Announcements : ${summary.announcements.created} created, ${summary.announcements.skipped} skipped`);
  console.log('=================================\n');

  await mongoose.connection.close();
  process.exit(0);
};

runSeed().catch(async (error) => {
  console.error('Seed failed:', error.message);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
  process.exit(1);
});
