import mongoose from 'mongoose';
import './User.js';
import softDeletePlugin from './plugins/softDelete.js';
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORIES_MAP,
} from '../config/constants.js';

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    content: {
      type: String,
      required: [true, 'Content is required'],
      trim: true,
      minlength: [10, 'Content must be at least 10 characters'],
      maxlength: [5000, 'Content cannot exceed 5000 characters'],
    },
    category: {
      type: String,
      enum: ANNOUNCEMENT_CATEGORIES,
      default: ANNOUNCEMENT_CATEGORIES_MAP.NOTICE,
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    eventDate: {
      type: Date,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author is required'],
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

announcementSchema.plugin(softDeletePlugin);

announcementSchema.index({ isPinned: -1, createdAt: -1 });
announcementSchema.index({ category: 1, isPinned: -1, createdAt: -1 });
announcementSchema.index({ deletedAt: 1, createdAt: -1 });

const Announcement = mongoose.model('Announcement', announcementSchema);

export default Announcement;
