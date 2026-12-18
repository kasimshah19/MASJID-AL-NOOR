import mongoose from 'mongoose';

const hijriMonthStartSchema = new mongoose.Schema(
  {
    hijriYear: {
      type: Number,
      required: true,
      min: 1400,
      max: 1600,
    },
    hijriMonth: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    startsOn: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'startsOn must be YYYY-MM-DD'],
    },
    source: {
      type: String,
      required: [true, 'Confirmation source is required'],
      trim: true,
      minlength: [2, 'Source must be at least 2 characters'],
      maxlength: [120, 'Source cannot exceed 120 characters'],
    },
    note: {
      type: String,
      trim: true,
      maxlength: [200, 'Note cannot exceed 200 characters'],
      default: '',
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    confirmedByName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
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

hijriMonthStartSchema.index({ hijriYear: 1, hijriMonth: 1 }, { unique: true });

const HijriMonthStart = mongoose.model('HijriMonthStart', hijriMonthStartSchema);

export default HijriMonthStart;
