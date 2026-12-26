import mongoose from 'mongoose';

const evaluationHistorySchema = new mongoose.Schema(
  {
    evaluatedAt: { type: Date, default: Date.now },
    evaluatedBy: { type: String, default: 'System' },
    condition: { type: String, default: 'Good' },
    status: { type: String, default: 'Compliant' },
    stockChecked: { type: Number, default: 0 },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const ppeItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    category: {
      type: String,
      enum: ['Respiratory', 'Eye & Face', 'Hand Protection', 'Body Protection', 'Foot Protection', 'Hearing', 'Spill Response'],
      required: true,
      index: true,
    },
    standard: { type: String, default: '', trim: true }, // e.g., EN 374, ANSI Z87.1, NIOSH N95
    manufacturer: { type: String, default: '', trim: true },
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true,
    },
    stockQty: { type: Number, required: true, default: 0, min: 0 },
    reorderLevel: { type: Number, required: true, default: 10, min: 0 },
    unit: { type: String, default: 'pcs', trim: true },
    condition: {
      type: String,
      enum: ['Good', 'Fair', 'Needs Replacement', 'Out of Service'],
      default: 'Good',
    },
    stockStatus: {
      type: String,
      enum: ['In Stock', 'Low Stock', 'Out of Stock'],
      default: 'In Stock',
    },
    expirationDate: { type: Date, default: null },
    linkedHazards: [{ type: String }],
    assignedChemicals: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Chemical' }],
    evaluationStatus: {
      type: String,
      enum: ['Compliant', 'Needs Inspection', 'Action Required'],
      default: 'Compliant',
      index: true,
    },
    lastEvaluatedAt: { type: Date, default: null },
    lastEvaluatedBy: { type: String, default: '' },
    evaluationNotes: { type: String, default: '' },
    evaluationHistory: { type: [evaluationHistorySchema], default: [] },
  },
  { timestamps: true }
);

ppeItemSchema.pre('save', function (next) {
  if (this.stockQty <= 0) {
    this.stockStatus = 'Out of Stock';
  } else if (this.stockQty <= this.reorderLevel) {
    this.stockStatus = 'Low Stock';
  } else {
    this.stockStatus = 'In Stock';
  }
  next();
});

export default mongoose.model('PpeItem', ppeItemSchema);
