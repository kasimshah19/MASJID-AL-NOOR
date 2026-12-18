import env from '../config/env.js';
import { AUDIT_ACTIONS } from '../config/constants.js';
import PrayerTime from '../models/PrayerTime.js';
import ApiError from '../utils/ApiError.js';
import { getNextPrayer, getTodayInfo } from '../utils/prayerSchedule.js';
import { recordAudit } from './audit.service.js';

const formatPublicPrayer = (doc) => ({
  _id: doc._id,
  name: doc.name,
  azaanTime: doc.azaanTime,
  jamaatTime: doc.jamaatTime,
  order: doc.order,
  updatedAt: doc.updatedAt,
});

/**
 * Fetch all 6 prayer times sorted by display order along with computed nextPrayer and metadata.
 */
export const getAllPrayerTimes = async () => {
  const docs = await PrayerTime.find()
    .sort({ order: 1 })
    .populate('updatedBy', 'name')
    .lean();

  const prayers = docs.map(formatPublicPrayer);
  const now = new Date();
  const { isFriday } = getTodayInfo(now, env.tz);
  const nextPrayer = getNextPrayer(prayers, now, env.tz);

  let latestDoc = null;
  for (const doc of docs) {
    if (
      doc.updatedAt &&
      (!latestDoc || new Date(doc.updatedAt) > new Date(latestDoc.updatedAt))
    ) {
      latestDoc = doc;
    }
  }

  return {
    prayers,
    nextPrayer,
    serverTime: now.toISOString(),
    timeZone: env.tz,
    isFriday,
    lastUpdatedAt: latestDoc?.updatedAt
      ? new Date(latestDoc.updatedAt).toISOString()
      : null,
    lastUpdatedBy: latestDoc?.updatedBy?.name || null,
  };
};

/**
 * Update a single prayer's Azaan and Jamaat times.
 * Concurrency policy: last write wins.
 */
export const updateOnePrayer = async (
  name,
  { azaanTime, jamaatTime },
  actor,
  req = null
) => {
  const prayer = await PrayerTime.findOne({ name });
  if (!prayer) {
    throw ApiError.notFound(`Prayer time "${name}" not found`);
  }

  if (prayer.azaanTime === azaanTime && prayer.jamaatTime === jamaatTime) {
    await prayer.populate('updatedBy', 'name');
    return prayer.toJSON();
  }

  const actorId = actor?._id || actor?.id || actor;
  prayer.azaanTime = azaanTime;
  prayer.jamaatTime = jamaatTime;
  prayer.updatedBy = actorId;
  await prayer.save();
  await prayer.populate('updatedBy', 'name');

  await recordAudit({
    req,
    actor: typeof actor === 'object' ? actor : null,
    action: AUDIT_ACTIONS.PRAYERS_UPDATED,
    entityType: 'PrayerTime',
    entityId: prayer._id,
    metadata: { updatedPrayers: [name] },
  });

  return prayer.toJSON();
};

/**
 * Update all 6 prayer times using a single bulkWrite for all-or-nothing validation & persistence.
 * Concurrency policy: last write wins.
 */
export const updateAllPrayers = async (prayersPayload, actor, req = null) => {
  const existingDocs = await PrayerTime.find().sort({ order: 1 }).lean();
  const existingByName = new Map(existingDocs.map((d) => [d.name, d]));

  for (const item of prayersPayload) {
    if (!existingByName.has(item.name)) {
      throw ApiError.notFound(`Prayer time "${item.name}" not found`);
    }
  }

  const changedItems = prayersPayload.filter((item) => {
    const current = existingByName.get(item.name);
    return (
      current.azaanTime !== item.azaanTime ||
      current.jamaatTime !== item.jamaatTime
    );
  });

  if (changedItems.length === 0) {
    return getAllPrayerTimes();
  }

  const actorId = actor?._id || actor?.id || actor;

  await PrayerTime.bulkWrite(
    changedItems.map((item) => ({
      updateOne: {
        filter: { name: item.name },
        update: {
          $set: {
            azaanTime: item.azaanTime,
            jamaatTime: item.jamaatTime,
            updatedBy: actorId,
          },
        },
      },
    }))
  );

  await recordAudit({
    req,
    actor: typeof actor === 'object' ? actor : null,
    action: AUDIT_ACTIONS.PRAYERS_UPDATED,
    entityType: 'PrayerTime',
    entityId: null,
    metadata: { updatedPrayers: changedItems.map((item) => item.name) },
  });

  return getAllPrayerTimes();
};
