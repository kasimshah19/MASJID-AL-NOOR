import mongoose from 'mongoose';
import {
  SPECIAL_TIMING_STATUS_VALUES,
  SPECIAL_TIMING_STATUSES,
  SPECIAL_TIMING_TYPE_VALUES,
  TIME_24H_REGEX,
} from '../config/constants.js';

const specialSessionSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    time: {
      type: String,
      required: true,
      match: [TIME_24H_REGEX, 'Session time must be in 24-hour HH:mm format'],
    },
    venue: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    note: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
  },
  { _id: false }
);

const specialTimingSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: SPECIAL_TIMING_TYPE_VALUES,
      required: true,
    },
    hijriYear: {
      type: Number,
      required: true,
      min: 1400,
      max: 1600,
    },
    status: {
      type: String,
      enum: SPECIAL_TIMING_STATUS_VALUES,
      default: SPECIAL_TIMING_STATUSES.DRAFT,
      required: true,
    },
    sessions: {
      type: [specialSessionSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 4,
        message: 'Between 1 and 4 prayer sessions are required',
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
        return ret;
      },
    },
  }
);

specialTimingSchema.index({ type: 1, hijriYear: 1 }, { unique: true });

const SpecialTiming = mongoose.model('SpecialTiming', specialTimingSchema);

export default SpecialTiming;
