import mongoose from 'mongoose';

const sdsSectionSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true },
    title: { type: String, required: true },
    summary: { type: String, default: '' },
  },
  { _id: false }
);

const sdsDocumentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    documentNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    chemicalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Chemical',
      default: null,
      index: true,
    },
    chemicalName: { type: String, required: true, trim: true },
    casNumber: { type: String, required: true, trim: true, index: true },
    supplier: { type: String, default: '', trim: true },
    version: { type: String, default: '1.0', trim: true },
    language: { type: String, default: 'English', trim: true },
    revisionDate: { type: Date, required: true, default: Date.now },
    nextReviewDate: { type: Date, required: true },
    reviewStatus: {
      type: String,
      enum: ['Approved', 'Needs Review', 'Expired', 'Draft'],
      default: 'Needs Review',
      index: true,
    },
    signalWord: {
      type: String,
      enum: ['Danger', 'Warning', 'None'],
      default: 'Warning',
    },
    ghsPictograms: [{ type: String }],
    fileName: { type: String, default: '' },
    originalFileName: { type: String, default: '' },
    fileSize: { type: Number, default: 0 },
    mimeType: { type: String, default: '' },
    filePath: { type: String, default: '' },
    externalUrl: { type: String, default: '' },
    locationIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Location' }],
    sections: { type: [sdsSectionSchema], default: [] },
    reviewNotes: { type: String, default: '' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('SdsDocument', sdsDocumentSchema);
