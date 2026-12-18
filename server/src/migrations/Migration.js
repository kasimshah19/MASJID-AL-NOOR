import mongoose from 'mongoose';

const migrationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    appliedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    collection: 'migrations',
    strict: true,
  }
);

const Migration = mongoose.model('Migration', migrationSchema);

export default Migration;
