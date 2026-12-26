import mongoose from 'mongoose';
import crypto from 'crypto';

const chemicalSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    casNumber: { type: String, required: true, trim: true, index: true },
    formula: { type: String, default: '', trim: true },
    synonyms: [{ type: String, trim: true }],
    supplier: { type: String, default: '', trim: true },
    internalCode: { type: String, default: '', trim: true },
    category: {
      type: String,
      default: 'Industrial Chemical',
      trim: true,
    },
    physicalState: {
      type: String,
      enum: ['Liquid', 'Solid', 'Gas', 'Aerosol', 'Powder', 'Gel'],
      default: 'Liquid',
    },
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true,
    },
    storageArea: { type: String, default: '', trim: true },
    storageConditions: { type: String, default: 'Cool, dry, well-ventilated area', trim: true },
    quantity: { type: Number, default: 0, min: 0 },
    unit: { type: String, default: 'L', trim: true },
    minThreshold: { type: Number, default: 5, min: 0 },
    isAvailable: { type: Boolean, default: true, index: true },
    availabilityStatus: {
      type: String,
      enum: ['Available', 'Low Stock', 'Out of Stock', 'Quarantined'],
      default: 'Available',
    },
    hazardClass: { type: String, default: 'Non-hazardous', trim: true },
    signalWord: {
      type: String,
      enum: ['Danger', 'Warning', 'None'],
      default: 'Warning',
    },
    ghsPictograms: [{ type: String }],
    hazardStatements: [{ type: String }],
    riskLevel: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Low',
      index: true,
    },
    nfpa: {
      health: { type: Number, default: 0, min: 0, max: 4 },
      flammability: { type: Number, default: 0, min: 0, max: 4 },
      instability: { type: Number, default: 0, min: 0, max: 4 },
      special: { type: String, default: '' },
    },
    requiredPpe: [{ type: String }],
    qrCodeToken: {
      type: String,
      unique: true,
      index: true,
      default: () => `CHM-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
    },
    sdsId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SdsDocument',
      default: null,
    },
    notes: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

chemicalSchema.pre('save', function (next) {
  if (this.availabilityStatus !== 'Quarantined') {
    if (this.quantity <= 0) {
      this.availabilityStatus = 'Out of Stock';
      this.isAvailable = false;
    } else if (this.quantity <= this.minThreshold) {
      this.availabilityStatus = 'Low Stock';
      this.isAvailable = true;
    } else {
      this.availabilityStatus = 'Available';
      this.isAvailable = true;
    }
  } else {
    this.isAvailable = false;
  }
  next();
});

export default mongoose.model('Chemical', chemicalSchema);
