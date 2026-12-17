/**
 * Centralized domain constants for MASJID AL-NOOR.
 * Avoid magic strings across models, validators, services, and seed scripts.
 */

export const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  IMAM: 'IMAM',
  MEMBER: 'MEMBER',
});

export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

export const PRAYERS = Object.freeze({
  FAJR: 'FAJR',
  ZUHR: 'ZUHR',
  ASR: 'ASR',
  MAGHRIB: 'MAGHRIB',
  ISHA: 'ISHA',
  JUMMAH: 'JUMMAH',
});

export const PRAYER_NAMES = Object.freeze(Object.values(PRAYERS));

export const DAILY_PRAYER_ORDER = Object.freeze([
  PRAYERS.FAJR,
  PRAYERS.ZUHR,
  PRAYERS.ASR,
  PRAYERS.MAGHRIB,
  PRAYERS.ISHA,
]);

export const ANNOUNCEMENT_CATEGORIES_MAP = Object.freeze({
  NOTICE: 'NOTICE',
  UPDATE: 'UPDATE',
  PROGRAM: 'PROGRAM',
});

export const ANNOUNCEMENT_CATEGORIES = Object.freeze(
  Object.values(ANNOUNCEMENT_CATEGORIES_MAP)
);

export const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const DB_STATES = Object.freeze({
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
});

export const COOKIE_NAME = 'masjid_token';

export const COOKIE_MODES = Object.freeze({
  PROXY: 'proxy',
  CROSS_SITE: 'cross-site',
});

export const ERROR_CODES = Object.freeze({
  PASSWORD_CHANGE_REQUIRED: 'PASSWORD_CHANGE_REQUIRED',
});

export const USER_SORT_FIELDS = Object.freeze([
  'createdAt',
  'name',
  'role',
  'lastLoginAt',
]);
