import mongoose from 'mongoose';

const DEFAULT_SETTINGS = Object.freeze({
  name: 'MASJID AL-NOOR',
  arabicName: 'مسجد النور',
  tagline: 'House of Light',
  welcomeMessage:
    'Welcome to Masjid Al-Noor, a peaceful sanctuary for daily prayer, spiritual reflection, and community service. Everyone is warmly invited to join our daily jamaat and weekly gatherings.',
  // Placeholder fields to be updated by Admin in Masjid Settings
  aboutText:
    '[Placeholder] Masjid Al-Noor serves the local congregation as a welcoming house of worship, learning, and quiet reflection. Update this overview anytime from Admin > Masjid Settings.',
  openingNote: '[Placeholder] Open daily for all five congregational prayers and Jumuah.',
  address: '123 Noor Avenue, Community District (Placeholder Address)',
  phone: '+91 00000 00000',
  email: 'info@masjidalnoor.com',
  whatsappNumber: '',
  googleMapsUrl: 'https://maps.google.com/?q=Masjid+Al-Noor',
  facebookUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  heroImageUrl: '',
  photoUrl: '',
  imagePublicIds: {
    heroImagePublicId: '',
    photoPublicId: '',
  },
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
    aboutText: {
      type: String,
      trim: true,
      maxlength: [3000, 'About text cannot exceed 3000 characters'],
      default: '',
    },
    establishedYear: {
      type: Number,
      min: [1000, 'Established year must be at least 1000'],
      max: [new Date().getFullYear() + 1, 'Established year cannot be in the future'],
      default: null,
    },
    openingNote: {
      type: String,
      trim: true,
      maxlength: [200, 'Opening note cannot exceed 200 characters'],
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
    whatsappNumber: {
      type: String,
      trim: true,
      default: '',
    },
    googleMapsUrl: {
      type: String,
      trim: true,
      default: '',
    },
    facebookUrl: {
      type: String,
      trim: true,
      default: '',
    },
    instagramUrl: {
      type: String,
      trim: true,
      default: '',
    },
    youtubeUrl: {
      type: String,
      trim: true,
      default: '',
    },
    heroImageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    photoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    imagePublicIds: {
      heroImagePublicId: {
        type: String,
        trim: true,
        default: '',
      },
      photoPublicId: {
        type: String,
        trim: true,
        default: '',
      },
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
        delete ret.imagePublicIds;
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

export { DEFAULT_SETTINGS };

const MasjidSettings = mongoose.model('MasjidSettings', masjidSettingsSchema);

export default MasjidSettings;
