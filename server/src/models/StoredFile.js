import mongoose from 'mongoose';
import softDeletePlugin from './plugins/softDelete.js';
import {
  FILE_VISIBILITIES,
  FILE_VISIBILITY_VALUES,
  STORAGE_PROVIDER_VALUES,
  STORED_FILE_KINDS,
  STORED_FILE_KIND_VALUES,
} from '../config/constants.js';

const storedFileSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'Storage key is required'],
      trim: true,
    },
    provider: {
      type: String,
      required: true,
      enum: STORAGE_PROVIDER_VALUES,
    },
    url: {
      type: String,
      default: '',
      trim: true,
    },
    kind: {
      type: String,
      required: true,
      enum: STORED_FILE_KIND_VALUES,
      default: STORED_FILE_KINDS.GENERIC,
    },
    visibility: {
      type: String,
      required: true,
      enum: FILE_VISIBILITY_VALUES,
      default: FILE_VISIBILITIES.PUBLIC,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    entityType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    entityId: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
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

storedFileSchema.plugin(softDeletePlugin);

// Partial unique index ensures active keys cannot collide while allowing clean soft-delete retention
storedFileSchema.index(
  { key: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } }
);
storedFileSchema.index({ entityType: 1, entityId: 1 });

const StoredFile = mongoose.model('StoredFile', storedFileSchema);

export default StoredFile;
