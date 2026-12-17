import mongoose from 'mongoose';

const DEFAULT_SETTINGS = Object.freeze({
  name: 'MASJID AL-NOOR',
  arabicName: 'مسجد النور',
  tagline: 'House of Light',
  welcomeMessage:
    'Welcome to Masjid Al-Noor, a peaceful sanctuary for daily prayer, spiritual growth, and community service. Everyone is warmly invited to join our daily jamaat and weekly programs.',
  // Placeholder values to be updated by Admin in later phases
  address: '123 Noor Avenue, Community District (Placeholder Address)',
  phone: '+91 00000 00000 (Placeholder)',
  email: 'info@masjidalnoor.com',
  googleMapsUrl: 'https://maps.google.com/?q=Masjid+Al-Noor',
  photoUrl: '',
});

const masjidSettingsSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Masjid name is required'],
      trim: true,
    },
    arabicName: {
      type: String,
      required: [true, 'Arabic name is required'],
      trim: true,
    },
    tagline: {
      type: String,
      trim: true,
      default: '',
    },
    welcomeMessage: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    googleMapsUrl: {
      type: String,
      trim: true,
      default: '',
    },
    photoUrl: {
      type: String,
      trim: true,
      default: '',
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

/**
 * Returns the singleton MasjidSettings document, creating it with defaults if none exists.
 */
masjidSettingsSchema.statics.getSettings = async function () {
  let settings = await this.findOne();
  if (!settings) {
    settings = await this.create(DEFAULT_SETTINGS);
  }
  return settings;
};

const MasjidSettings = mongoose.model('MasjidSettings', masjidSettingsSchema);

export default MasjidSettings;
