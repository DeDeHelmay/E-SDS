import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, default: 'System' },
    actorEmail: { type: String, default: 'system@esds.local' },
    actorRole: { type: String, default: 'system' },
    action: {
      type: String,
      enum: ['CREATE', 'UPDATE', 'DELETE', 'REVIEW', 'EVALUATE', 'LOGIN', 'EXPORT', 'REGENERATE'],
      required: true,
      index: true,
    },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, default: '' },
    entityName: { type: String, default: '' },
    summary: { type: String, required: true },
    changes: { type: mongoose.Schema.Types.Mixed, default: null },
    locationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    ipAddress: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('AuditLog', auditLogSchema);
