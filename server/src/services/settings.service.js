import MasjidSettings from '../models/MasjidSettings.js';

/**
 * Retrieve the singleton masjid settings document.
 */
export const getMasjidSettings = async () => {
  return MasjidSettings.getSettings();
};
