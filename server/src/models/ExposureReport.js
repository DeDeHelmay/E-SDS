import mongoose from 'mongoose';

const exposureReportSchema = new mongoose.Schema(
  {
    reportCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    chemicalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Chemical',
      default: null,
    },
    chemicalName: { type: String, default: '', trim: true },
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true,
    },
    affectedPerson: { type: String, required: true, trim: true },
    department: { type: String, default: '', trim: true },
    exposureType: {
      type: String,
      enum: ['Inhalation', 'Skin Contact', 'Eye Contact', 'Ingestion', 'Spill / Vapor', 'Other'],
      required: true,
    },
    durationMinutes: { type: Number, default: 5, min: 0 },
    severity: {
      type: String,
      enum: ['Minor', 'Moderate', 'Serious', 'Critical'],
      default: 'Moderate',
      index: true,
    },
    dateOccurred: { type: Date, required: true, default: Date.now },
    symptoms: { type: String, default: '' },
    immediateAction: { type: String, default: '' },
    medicalFollowUp: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['Open', 'Under Investigation', 'Reviewed', 'Closed'],
      default: 'Open',
      index: true,
    },
    reviewerNotes: { type: String, default: '' },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('ExposureReport', exposureReportSchema);
