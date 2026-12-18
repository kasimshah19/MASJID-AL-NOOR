import mongoose from 'mongoose';

/**
 * Pure query-filter helper (exported for unit tests without MongoDB).
 * Injects `{ deletedAt: null }` unless `withDeleted` / `onlyDeleted` mode is active
 * or the caller already supplied an explicit `deletedAt` constraint.
 */
export const applySoftDeleteFilter = (filter = {}, mode = 'default') => {
  if (mode === 'withDeleted') {
    return { ...filter };
  }

  if (mode === 'onlyDeleted') {
    return {
      ...filter,
      deletedAt: { $ne: null },
    };
  }

  if (filter && Object.prototype.hasOwnProperty.call(filter, 'deletedAt')) {
    return { ...filter };
  }

  return {
    ...filter,
    deletedAt: null,
  };
};

/**
 * Pure aggregate-pipeline helper (exported for unit tests without MongoDB).
 * Prepends `{ $match: { deletedAt: null } }` unless `withDeleted`, `onlyDeleted`,
 * or an explicit leading `$match.deletedAt` stage is already present.
 */
export const applySoftDeleteAggregate = (pipeline = [], options = {}) => {
  const mode = options?.onlyDeleted
    ? 'onlyDeleted'
    : options?.withDeleted
      ? 'withDeleted'
      : 'default';

  if (mode === 'withDeleted') {
    return [...pipeline];
  }

  if (mode === 'onlyDeleted') {
    return [{ $match: { deletedAt: { $ne: null } } }, ...pipeline];
  }

  const firstStage = pipeline[0];
  if (
    firstStage?.$match &&
    Object.prototype.hasOwnProperty.call(firstStage.$match, 'deletedAt')
  ) {
    return [...pipeline];
  }

  return [{ $match: { deletedAt: null } }, ...pipeline];
};

/**
 * Mongoose soft-delete plugin.
 *
 * Adds `deletedAt` (indexed Date, null when active) and `deletedBy` (ObjectId User).
 * Note: Any unique index on a soft-deletable model must use a partial index with
 * `partialFilterExpression: { deletedAt: null }` so soft-deleted records do not block reuse.
 */
export default function softDeletePlugin(schema) {
  schema.add({
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  });

  schema.query.withDeleted = function () {
    this._softDeleteMode = 'withDeleted';
    return this;
  };

  schema.query.onlyDeleted = function () {
    this._softDeleteMode = 'onlyDeleted';
    return this;
  };

  const queryHooks = [
    'find',
    'findOne',
    'findOneAndUpdate',
    'countDocuments',
    'updateOne',
    'updateMany',
  ];

  for (const hook of queryHooks) {
    schema.pre(hook, function () {
      const mode = this._softDeleteMode || 'default';
      const nextFilter = applySoftDeleteFilter(this.getFilter(), mode);
      this.setQuery(nextFilter);
    });
  }

  schema.pre('aggregate', function () {
    const pipeline = this.pipeline();
    const nextPipeline = applySoftDeleteAggregate(pipeline, this.options);
    if (nextPipeline.length !== pipeline.length) {
      pipeline.unshift(nextPipeline[0]);
    }
  });

  schema.methods.softDelete = async function (actorId = null) {
    this.deletedAt = new Date();
    this.deletedBy = actorId || null;
    await this.save();
    return this;
  };

  schema.methods.restore = async function () {
    this.deletedAt = null;
    this.deletedBy = null;
    await this.save();
    return this;
  };

  schema.statics.softDeleteById = async function (id, actorId = null) {
    const doc = await this.findById(id);
    if (!doc) return null;
    return doc.softDelete(actorId);
  };

  schema.statics.restoreById = async function (id) {
    const doc = await this.findOne({ _id: id }).onlyDeleted();
    if (!doc) return null;
    return doc.restore();
  };

  /**
   * Test-only purge helper to hard-delete documents created during automated verification runs.
   */
  schema.statics.hardDeleteByIds = async function (ids = []) {
    if (!Array.isArray(ids) || ids.length === 0) return { deletedCount: 0 };
    return this.collection.deleteMany({ _id: { $in: ids } });
  };
}
