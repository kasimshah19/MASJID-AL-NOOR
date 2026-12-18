import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  ASR_SCHOOL_IDS,
  ASR_SCHOOLS,
  CALC_METHOD_IDS,
  DEFAULT_PRAYER_COORDS,
  JAMAAT_ROUND_OPTIONS,
  JAMAAT_RULE_TYPE_VALUES,
  JAMAAT_RULE_TYPES,
  PRAYER_MODE_VALUES,
  PRAYER_MODES,
  PRAYER_NAMES,
  PRAYERS,
  TIME_24H_REGEX,
} from '../config/constants.js';
import PrayerTime from './PrayerTime.js';

const DEFAULT_FIXED_JAMAAT = Object.freeze({
  [PRAYERS.FAJR]: '05:45',
  [PRAYERS.ZUHR]: '13:30',
  [PRAYERS.ASR]: '17:15',
  [PRAYERS.MAGHRIB]: '18:35',
  [PRAYERS.ISHA]: '20:30',
});

const jamaatRuleSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: JAMAAT_RULE_TYPE_VALUES,
      default: JAMAAT_RULE_TYPES.FIXED,
      required: true,
    },
    fixedTime: {
      type: String,
      default: null,
      validate: {
        validator: (val) => val === null || val === undefined || TIME_24H_REGEX.test(val),
        message: 'Jamaat fixed time must be in 24-hour HH:mm format',
      },
    },
    offsetMinutes: {
      type: Number,
      min: 0,
      max: 120,
      default: 15,
    },
    roundUpTo: {
      type: Number,
      enum: JAMAAT_ROUND_OPTIONS,
      default: 5,
    },
  },
  { _id: false }
);

const jummahExtraSessionSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    azaanTime: {
      type: String,
      required: true,
      match: [TIME_24H_REGEX, 'Azaan time must be in 24-hour HH:mm format'],
    },
    khutbahTime: {
      type: String,
      required: true,
      match: [TIME_24H_REGEX, 'Khutbah time must be in 24-hour HH:mm format'],
    },
    jamaatTime: {
      type: String,
      required: true,
      match: [TIME_24H_REGEX, 'Jamaat time must be in 24-hour HH:mm format'],
    },
  },
  { _id: false }
);

const changeNoticeSchema = new mongoose.Schema(
  {
    prayer: {
      type: String,
      enum: PRAYER_NAMES,
      required: true,
    },
    kind: {
      type: String,
      enum: ['jamaat_changed'],
      default: 'jamaat_changed',
      required: true,
    },
    at: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: false }
);

export const isValidIanaTimeZone = (tz) => {
  if (typeof tz !== 'string' || !tz.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz.trim() }).format(new Date());
    return true;
  } catch {
    return false;
  }
};

/**
 * Compute deterministic SHA-256 fingerprint over calculation-sensitive fields.
 * Changing any of these fields invalidates prior Imam verification automatically.
 */
export const computeVerificationFingerprint = (settings) => {
  const s = settings || {};
  const offsets = s.azaanOffsets || {};
  const forbidden = s.forbiddenWindows || {};
  const ramadan = s.ramadan || {};

  const canonical = {
    latitude: Number(s.latitude ?? DEFAULT_PRAYER_COORDS.LATITUDE),
    longitude: Number(s.longitude ?? DEFAULT_PRAYER_COORDS.LONGITUDE),
    timezone: String(s.timezone || DEFAULT_PRAYER_COORDS.TIMEZONE),
    calcMethod: Number(s.calcMethod ?? 1),
    school: Number(s.school ?? ASR_SCHOOLS.HANAFI),
    azaanOffsets: {
      FAJR: Number(offsets.FAJR ?? 0),
      ZUHR: Number(offsets.ZUHR ?? 0),
      ASR: Number(offsets.ASR ?? 0),
      MAGHRIB: Number(offsets.MAGHRIB ?? 0),
      ISHA: Number(offsets.ISHA ?? 0),
    },
    forbiddenWindows: {
      sunriseMinutes: Number(forbidden.sunriseMinutes ?? 15),
      zawalMinutes: Number(forbidden.zawalMinutes ?? 10),
      sunsetMinutes: Number(forbidden.sunsetMinutes ?? 20),
    },
    sehriPrecautionMinutes: Number(ramadan.sehriPrecautionMinutes ?? 0),
    iftarOffsetMinutes: Number(ramadan.iftarOffsetMinutes ?? 0),
  };

  return crypto
    .createHash('sha256')
    .update(JSON.stringify(canonical))
    .digest('hex');
};

export const isVerificationCurrentlyValid = (settings) => {
  if (!settings?.verification?.verified) return false;
  if (!settings.verification.fingerprint) return false;
  return (
    settings.verification.fingerprint === computeVerificationFingerprint(settings)
  );
};

export const buildDefaultPrayerSettingsPayload = (prayerDocs = []) => {
  const byName = new Map(prayerDocs.map((p) => [p.name, p]));
  const ruleFor = (name) => ({
    type: JAMAAT_RULE_TYPES.FIXED,
    fixedTime: byName.get(name)?.jamaatTime || DEFAULT_FIXED_JAMAAT[name],
    offsetMinutes: 15,
    roundUpTo: 5,
  });

  return {
    singletonKey: 'DEFAULT',
    mode: PRAYER_MODES.MANUAL,
    latitude: DEFAULT_PRAYER_COORDS.LATITUDE,
    longitude: DEFAULT_PRAYER_COORDS.LONGITUDE,
    timezone: DEFAULT_PRAYER_COORDS.TIMEZONE,
    calcMethod: 1,
    school: ASR_SCHOOLS.HANAFI,
    azaanOffsets: {
      FAJR: 0,
      ZUHR: 0,
      ASR: 0,
      MAGHRIB: 0,
      ISHA: 0,
    },
    jamaatRules: {
      FAJR: ruleFor(PRAYERS.FAJR),
      ZUHR: ruleFor(PRAYERS.ZUHR),
      ASR: ruleFor(PRAYERS.ASR),
      MAGHRIB: ruleFor(PRAYERS.MAGHRIB),
      ISHA: ruleFor(PRAYERS.ISHA),
    },
    jummahExtraSessions: [],
    ramadan: {
      taraweehTime: null,
      taraweehRakats: null,
      sehriPrecautionMinutes: 0,
      iftarOffsetMinutes: 0,
    },
    forbiddenWindows: {
      sunriseMinutes: 15,
      zawalMinutes: 10,
      sunsetMinutes: 20,
    },
    hijriAdjustmentDays: 0,
    verification: {
      verified: false,
      verifiedBy: null,
      verifiedByName: '',
      verifiedAt: null,
      note: '',
      fingerprint: '',
    },
    changeNotices: [],
  };
};

const prayerSettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'DEFAULT',
      unique: true,
    },
    mode: {
      type: String,
      enum: PRAYER_MODE_VALUES,
      default: PRAYER_MODES.MANUAL,
      required: true,
    },
    latitude: {
      type: Number,
      min: -90,
      max: 90,
      default: DEFAULT_PRAYER_COORDS.LATITUDE,
      required: true,
    },
    longitude: {
      type: Number,
      min: -180,
      max: 180,
      default: DEFAULT_PRAYER_COORDS.LONGITUDE,
      required: true,
    },
    timezone: {
      type: String,
      trim: true,
      default: DEFAULT_PRAYER_COORDS.TIMEZONE,
      validate: {
        validator: isValidIanaTimeZone,
        message: 'Invalid IANA timezone identifier',
      },
      required: true,
    },
    calcMethod: {
      type: Number,
      enum: CALC_METHOD_IDS,
      default: 1,
      required: true,
    },
    school: {
      type: Number,
      enum: ASR_SCHOOL_IDS,
      default: ASR_SCHOOLS.HANAFI,
      required: true,
    },
    azaanOffsets: {
      FAJR: { type: Number, min: 0, max: 30, default: 0 },
      ZUHR: { type: Number, min: 0, max: 30, default: 0 },
      ASR: { type: Number, min: 0, max: 30, default: 0 },
      MAGHRIB: { type: Number, min: 0, max: 30, default: 0 },
      ISHA: { type: Number, min: 0, max: 30, default: 0 },
    },
    jamaatRules: {
      FAJR: { type: jamaatRuleSchema, default: () => ({ type: JAMAAT_RULE_TYPES.FIXED, fixedTime: DEFAULT_FIXED_JAMAAT.FAJR }) },
      ZUHR: { type: jamaatRuleSchema, default: () => ({ type: JAMAAT_RULE_TYPES.FIXED, fixedTime: DEFAULT_FIXED_JAMAAT.ZUHR }) },
      ASR: { type: jamaatRuleSchema, default: () => ({ type: JAMAAT_RULE_TYPES.FIXED, fixedTime: DEFAULT_FIXED_JAMAAT.ASR }) },
      MAGHRIB: { type: jamaatRuleSchema, default: () => ({ type: JAMAAT_RULE_TYPES.FIXED, fixedTime: DEFAULT_FIXED_JAMAAT.MAGHRIB }) },
      ISHA: { type: jamaatRuleSchema, default: () => ({ type: JAMAAT_RULE_TYPES.FIXED, fixedTime: DEFAULT_FIXED_JAMAAT.ISHA }) },
    },
    jummahExtraSessions: {
      type: [jummahExtraSessionSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 2,
        message: 'Maximum 2 extra Jumuah sessions allowed',
      },
    },
    ramadan: {
      taraweehTime: {
        type: String,
        default: null,
        validate: {
          validator: (val) => val === null || val === undefined || TIME_24H_REGEX.test(val),
          message: 'Taraweeh time must be in 24-hour HH:mm format',
        },
      },
      taraweehRakats: {
        type: Number,
        default: null,
        validate: {
          validator: (val) => val === null || val === undefined || val === 8 || val === 20,
          message: 'Taraweeh rakats must be 8 or 20',
        },
      },
      sehriPrecautionMinutes: { type: Number, min: 0, max: 30, default: 0 },
      iftarOffsetMinutes: { type: Number, min: 0, max: 10, default: 0 },
    },
    forbiddenWindows: {
      sunriseMinutes: { type: Number, min: 5, max: 45, default: 15 },
      zawalMinutes: { type: Number, min: 2, max: 30, default: 10 },
      sunsetMinutes: { type: Number, min: 5, max: 45, default: 20 },
    },
    hijriAdjustmentDays: {
      type: Number,
      min: -2,
      max: 2,
      default: 0,
    },
    verification: {
      verified: { type: Boolean, default: false },
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      verifiedByName: { type: String, trim: true, maxlength: 100, default: '' },
      verifiedAt: { type: Date, default: null },
      note: { type: String, trim: true, maxlength: 200, default: '' },
      fingerprint: { type: String, default: '' },
    },
    changeNotices: {
      type: [changeNoticeSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 10,
        message: 'Change notices capped at 10 entries',
      },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        delete ret.singletonKey;
        return ret;
      },
    },
  }
);

prayerSettingsSchema.statics.getSettings = async function () {
  let settings = await this.findOne({ singletonKey: 'DEFAULT' });
  if (!settings) {
    const existingPrayers = await PrayerTime.find().lean().catch(() => []);
    settings = await this.create(buildDefaultPrayerSettingsPayload(existingPrayers));
  }
  return settings;
};

const PrayerSettings = mongoose.model('PrayerSettings', prayerSettingsSchema);

export default PrayerSettings;
