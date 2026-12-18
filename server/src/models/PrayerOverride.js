import mongoose from 'mongoose';
import { OVERRIDE_PRAYER_NAMES, TIME_24H_REGEX } from '../config/constants.js';

const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const prayerOverrideSchema = new mongoose.Schema(
  {
    prayer: {
      type: String,
      enum: OVERRIDE_PRAYER_NAMES,
      required: [true, 'Prayer name is required'],
    },
    dateFrom: {
      type: String,
      required: [true, 'Start date is required'],
      match: [DATE_ISO_REGEX, 'dateFrom must be YYYY-MM-DD'],
    },
    dateTo: {
      type: String,
      required: [true, 'End date is required'],
      match: [DATE_ISO_REGEX, 'dateTo must be YYYY-MM-DD'],
    },
    azaanTime: {
      type: String,
      default: null,
      validate: {
        validator: (val) => val === null || val === undefined || TIME_24H_REGEX.test(val),
        message: 'azaanTime must be in 24-hour HH:mm format',
      },
    },
    jamaatTime: {
      type: String,
      default: null,
      validate: {
        validator: (val) => val === null || val === undefined || TIME_24H_REGEX.test(val),
        message: 'jamaatTime must be in 24-hour HH:mm format',
      },
    },
    reason: {
      type: String,
      required: [true, 'Reason is required'],
      trim: true,
      maxlength: [120, 'Reason cannot exceed 120 characters'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

prayerOverrideSchema.index({ prayer: 1, dateFrom: 1, dateTo: 1 });
prayerOverrideSchema.index({ dateTo: 1 });

const PrayerOverride = mongoose.model('PrayerOverride', prayerOverrideSchema);

export default PrayerOverride;
