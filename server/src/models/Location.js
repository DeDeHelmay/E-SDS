import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    building: { type: String, default: '', trim: true },
    floor: { type: String, default: '', trim: true },
    zone: { type: String, default: '', trim: true },
    locationType: {
      type: String,
      enum: ['Warehouse', 'Laboratory', 'Production', 'Storage Room', 'Utility', 'Office'],
      default: 'Laboratory',
    },
    managerName: { type: String, default: '', trim: true },
    safetyContact: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Location', locationSchema);
