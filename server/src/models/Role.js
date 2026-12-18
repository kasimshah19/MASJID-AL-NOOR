import mongoose from 'mongoose';
import { isValidPermission } from '../config/permissions.js';

const roleSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'Role key is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Role display name is required'],
      trim: true,
      maxlength: [60, 'Role name cannot exceed 60 characters'],
    },
    description: {
      type: String,
      required: [true, 'Role description is required'],
      trim: true,
      maxlength: [300, 'Role description cannot exceed 300 characters'],
    },
    permissions: {
      type: [String],
      default: [],
      validate: {
        validator(values) {
          return (
            Array.isArray(values) && values.every((perm) => isValidPermission(perm))
          );
        },
        message: 'Role contains one or more unknown permission strings',
      },
    },
    isSystem: {
      type: Boolean,
      default: true,
    },
    priority: {
      type: Number,
      required: [true, 'Role priority is required'],
      min: [1, 'Priority must be a positive number'],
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

roleSchema.index({ priority: 1 });

// Guard against accidentally deleting system roles via Mongoose delete queries
const blockSystemRoleDeletion = async function () {
  const filter = this.getFilter ? this.getFilter() : {};
  const docs = await this.model.find(filter).select('key isSystem').lean();
  if (docs.some((doc) => doc.isSystem)) {
    throw new Error('System roles cannot be deleted');
  }
};

roleSchema.pre('deleteOne', { query: true, document: false }, blockSystemRoleDeletion);
roleSchema.pre('deleteMany', { query: true, document: false }, blockSystemRoleDeletion);
roleSchema.pre('findOneAndDelete', { query: true, document: false }, blockSystemRoleDeletion);
roleSchema.pre('deleteOne', { document: true, query: false }, function () {
  if (this.isSystem) {
    throw new Error('System roles cannot be deleted');
  }
});

const Role = mongoose.model('Role', roleSchema);

export default Role;
