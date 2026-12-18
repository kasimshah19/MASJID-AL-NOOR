import mongoose from 'mongoose';
import { TIME_24H_REGEX } from '../config/constants.js';

const calcDaySchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'],
    },
    fajr: { type: String, required: true, match: TIME_24H_REGEX },
    sunrise: { type: String, required: true, match: TIME_24H_REGEX },
    dhuhr: { type: String, required: true, match: TIME_24H_REGEX },
    asr: { type: String, required: true, match: TIME_24H_REGEX },
    maghrib: { type: String, required: true, match: TIME_24H_REGEX },
    isha: { type: String, required: true, match: TIME_24H_REGEX },
  },
  { _id: false }
);

const prayerCalcCacheSchema = new mongoose.Schema(
  {
    paramsHash: {
      type: String,
      required: true,
      trim: true,
    },
    year: {
      type: Number,
      required: true,
      min: 2000,
      max: 2100,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    days: {
      type: [calcDaySchema],
      default: [],
    },
    source: {
      type: String,
      enum: ['aladhan', 'adhan-local'],
      required: true,
    },
    fetchedAt: {
      type: Date,
      required: true,
      default: Date.now,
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

prayerCalcCacheSchema.index({ paramsHash: 1, year: 1, month: 1 }, { unique: true });

const PrayerCalcCache = mongoose.model('PrayerCalcCache', prayerCalcCacheSchema);

export default PrayerCalcCache;
