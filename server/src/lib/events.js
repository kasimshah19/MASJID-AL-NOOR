import EventEmitter from 'node:events';

/**
 * Internal application event bus.
 * Notification listeners (Phase 13/22) can subscribe to `prayers.jamaat_changed` without modifying core services.
 */
class MasjidEventEmitter extends EventEmitter {}

export const masjidEvents = new MasjidEventEmitter();

export const INTERNAL_EVENTS = Object.freeze({
  PRAYERS_JAMAAT_CHANGED: 'prayers.jamaat_changed',
});

/**
 * Emit an internal notice whenever congregational Jamaat timings change.
 */
export const emitJamaatChanged = ({ prayers = [], source = 'manual', dateFrom = null, dateTo = null } = {}) => {
  if (!Array.isArray(prayers) || prayers.length === 0) return;
  masjidEvents.emit(INTERNAL_EVENTS.PRAYERS_JAMAAT_CHANGED, {
    prayers: [...prayers],
    source,
    dateFrom,
    dateTo,
    at: new Date().toISOString(),
  });
};
