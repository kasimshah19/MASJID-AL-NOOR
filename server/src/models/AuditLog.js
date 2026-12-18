import mongoose from 'mongoose';
import {
  AUDIT_ACTION_VALUES,
  AUDIT_OUTCOMES,
  AUDIT_OUTCOME_VALUES,
} from '../config/constants.js';

/**
 * Immutable append-only audit log collection.
 * Note: Database-level immutability in production requires a MongoDB user lacking
 * `update` / `delete` privileges on the `auditlogs` collection (documented in DEPLOYMENT.md).
 */
const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: {
      type: String,
      default: 'Guest',
      trim: true,
      maxlength: 120,
    },
    actorRoles: {
      type: [String],
      default: [],
    },
    action: {
      type: String,
      required: [true, 'Audit action is required'],
      enum: AUDIT_ACTION_VALUES,
    },
    entityType: {
      type: String,
      required: [true, 'Entity type is required'],
      trim: true,
      maxlength: 60,
    },
    entityId: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },
    outcome: {
      type: String,
      required: true,
      enum: AUDIT_OUTCOME_VALUES,
      default: AUDIT_OUTCOMES.SUCCESS,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ip: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80,
    },
    userAgent: {
      type: String,
      default: '',
      maxlength: 200,
    },
    requestId: {
      type: String,
      default: '',
      maxlength: 100,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    strict: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });

const throwImmutableError = (operation) => {
  throw new Error(`AuditLog records are immutable (${operation} is forbidden)`);
};

for (const hook of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'replaceOne',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
]) {
  auditLogSchema.pre(hook, { query: true, document: false }, function () {
    throwImmutableError(hook);
  });
}

auditLogSchema.pre('deleteOne', { document: true, query: false }, function () {
  throwImmutableError('document.deleteOne');
});

auditLogSchema.pre('save', function () {
  if (!this.isNew) {
    throwImmutableError('save-existing');
  }
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;
