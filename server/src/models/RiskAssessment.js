import mongoose from 'mongoose';
import { computeRiskScore, getRiskLevelFromScore } from '../utils/risk.js';

const riskAssessmentSchema = new mongoose.Schema(
  {
    assessmentCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    chemicalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Chemical',
      required: true,
      index: true,
    },
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true,
    },
    activity: { type: String, default: 'Routine handling & storage', trim: true },
    exposureRoutes: [{ type: String }],
    hazardDescription: { type: String, default: '' },
    likelihood: { type: Number, required: true, min: 1, max: 5, default: 2 },
    severity: { type: Number, required: true, min: 1, max: 5, default: 2 },
    riskScore: { type: Number, default: 4 },
    riskLevel: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Low',
      index: true,
    },
    existingControls: [{ type: String }],
    recommendedControls: [{ type: String }],
    requiredPpe: [{ type: String }],
    residualLikelihood: { type: Number, min: 1, max: 5, default: 1 },
    residualSeverity: { type: Number, min: 1, max: 5, default: 2 },
    residualScore: { type: Number, default: 2 },
    residualLevel: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Low',
    },
    status: {
      type: String,
      enum: ['Active', 'Review Required', 'Archived'],
      default: 'Active',
    },
    assessmentDate: { type: Date, default: Date.now },
    nextReviewDate: { type: Date, required: true },
    assessedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

riskAssessmentSchema.pre('save', function (next) {
  this.riskScore = computeRiskScore(this.likelihood, this.severity);
  this.riskLevel = getRiskLevelFromScore(this.riskScore);
  this.residualScore = computeRiskScore(this.residualLikelihood, this.residualSeverity);
  this.residualLevel = getRiskLevelFromScore(this.residualScore);
  next();
});

export default mongoose.model('RiskAssessment', riskAssessmentSchema);
