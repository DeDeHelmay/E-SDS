import mongoose from 'mongoose';

const hygieneReadingSchema = new mongoose.Schema(
  {
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true,
    },
    chemicalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Chemical',
      default: null,
    },
    sourceType: {
      type: String,
      enum: ['Sensor', 'Personal Air Sampling', 'PID', 'Laboratory'],
      required: true,
      index: true,
    },
    parameter: { type: String, required: true, trim: true }, // e.g., TVOC, H2S, PM2.5, Benzene, Acid Mist
    sensorId: { type: String, default: '', trim: true },
    zone: { type: String, default: '', trim: true },
    value: { type: Number, required: true },
    unit: { type: String, required: true, default: 'ppm', trim: true },
    oelLimit: { type: Number, required: true, default: 10 }, // Occupational Exposure Limit
    actionLevel: { type: Number, default: 5 },
    status: {
      type: String,
      enum: ['Normal', 'Warning', 'Exceedance'],
      default: 'Normal',
      index: true,
    },
    sampledBy: { type: String, default: 'Automated Sensor', trim: true },
    recordedAt: { type: Date, default: Date.now, index: true },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

hygieneReadingSchema.pre('save', function (next) {
  if (!this.actionLevel || this.actionLevel <= 0) {
    this.actionLevel = Number((this.oelLimit * 0.5).toFixed(2));
  }
  if (this.value >= this.oelLimit) {
    this.status = 'Exceedance';
  } else if (this.value >= this.actionLevel) {
    this.status = 'Warning';
  } else {
    this.status = 'Normal';
  }
  next();
});

export default mongoose.model('HygieneReading', hygieneReadingSchema);
