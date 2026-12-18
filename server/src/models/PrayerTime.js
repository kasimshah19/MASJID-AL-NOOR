import mongoose from 'mongoose';
import { PRAYER_NAMES, TIME_24H_REGEX } from '../config/constants.js';

const prayerTimeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      enum: PRAYER_NAMES,
      required: [true, 'Prayer name is required'],
      unique: true,
    },
    azaanTime: {
      type: String,
      required: [true, 'Azaan time is required'],
      match: [TIME_24H_REGEX, 'Azaan time must be in 24-hour HH:mm format'],
    },
    jamaatTime: {
      type: String,
      required: [true, 'Jamaat time is required'],
      match: [TIME_24H_REGEX, 'Jamaat time must be in 24-hour HH:mm format'],
    },
    khutbahTime: {
      type: String,
      default: null,
      validate: {
        validator(val) {
          if (val === null || val === undefined || val === '') return true;
          return TIME_24H_REGEX.test(val);
        },
        message: 'Khutbah time must be in 24-hour HH:mm format',
      },
    },
    order: {
      type: Number,
      required: [true, 'Display order is required'],
      min: 1,
      max: 6,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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

prayerTimeSchema.index({ order: 1 });

const PrayerTime = mongoose.model('PrayerTime', prayerTimeSchema);

export default PrayerTime;
