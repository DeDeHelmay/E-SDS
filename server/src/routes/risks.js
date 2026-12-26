import express from 'express';
import mongoose from 'mongoose';
import RiskAssessment from '../models/RiskAssessment.js';
import Chemical from '../models/Chemical.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { logAudit, diffFields } from '../utils/audit.js';
import { escapeRegex } from '../utils/risk.js';

const router = express.Router();

router.get(
  '/',
  authenticate,
  requirePermission('risk:read'),
  asyncHandler(async (req, res) => {
    const { search = '', locationId = 'all', riskLevel = 'all', status = 'all' } = req.query;
    const filter = {};

    if (locationId && locationId !== 'all' && mongoose.Types.ObjectId.isValid(locationId)) {
      filter.locationId = locationId;
    }
    if (riskLevel && riskLevel !== 'all') {
      filter.riskLevel = riskLevel;
    }
    if (status && status !== 'all') {
      filter.status = status;
    }

    let assessments = await RiskAssessment.find(filter)
      .populate('chemicalId', 'name casNumber formula hazardClass signalWord ghsPictograms riskLevel')
      .populate('locationId', 'name code building floor')
      .populate('assessedBy', 'fullName email')
      .sort({ riskScore: -1, updatedAt: -1 });

    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      assessments = assessments.filter(
        (a) =>
          rx.test(a.assessmentCode) ||
          rx.test(a.activity) ||
          rx.test(a.chemicalId?.name || '') ||
          rx.test(a.chemicalId?.casNumber || '')
      );
    }

    // Build 5x5 matrix cell counts
    const matrix = Array.from({ length: 5 }, (_, sIdx) =>
      Array.from({ length: 5 }, (_, lIdx) => ({
        likelihood: lIdx + 1,
        severity: 5 - sIdx,
        count: 0,
      }))
    );

    for (const a of assessments) {
      if (a.status === 'Archived') continue;
      const row = 5 - Math.min(5, Math.max(1, a.severity));
      const col = Math.min(5, Math.max(1, a.likelihood)) - 1;
      if (matrix[row]?.[col]) {
        matrix[row][col].count += 1;
      }
    }

    res.json({ assessments, total: assessments.length, matrix });
  })
);

router.post(
  '/',
  authenticate,
  requirePermission('risk:write'),
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const code = body.assessmentCode || `RA-${Date.now().toString().slice(-6)}`;
    const nextReviewDate = body.nextReviewDate
      ? new Date(body.nextReviewDate)
      : new Date(new Date().setFullYear(new Date().getFullYear() + 1));

    const assessment = await RiskAssessment.create({
      assessmentCode: code,
      chemicalId: body.chemicalId,
      locationId: body.locationId,
      activity: body.activity || 'Routine handling & storage',
      exposureRoutes: Array.isArray(body.exposureRoutes) ? body.exposureRoutes : [],
      hazardDescription: body.hazardDescription || '',
      likelihood: Number(body.likelihood) || 2,
      severity: Number(body.severity) || 2,
      existingControls: Array.isArray(body.existingControls) ? body.existingControls : [],
      recommendedControls: Array.isArray(body.recommendedControls) ? body.recommendedControls : [],
      requiredPpe: Array.isArray(body.requiredPpe) ? body.requiredPpe : [],
      residualLikelihood: Number(body.residualLikelihood) || 1,
      residualSeverity: Number(body.residualSeverity) || Number(body.severity) || 2,
      status: body.status || 'Active',
      assessmentDate: body.assessmentDate ? new Date(body.assessmentDate) : new Date(),
      nextReviewDate,
      assessedBy: req.user._id,
      notes: body.notes || '',
    });

    // Sync chemical's riskLevel and requiredPpe with its active risk assessment
    await Chemical.findByIdAndUpdate(assessment.chemicalId, {
      riskLevel: assessment.riskLevel,
      ...(assessment.requiredPpe.length ? { requiredPpe: assessment.requiredPpe } : {}),
    });

    const populated = await RiskAssessment.findById(assessment._id)
      .populate('chemicalId', 'name casNumber hazardClass signalWord ghsPictograms riskLevel')
      .populate('locationId', 'name code building floor')
      .populate('assessedBy', 'fullName email');

    await logAudit({
      req,
      action: 'CREATE',
      entityType: 'RiskAssessment',
      entityId: assessment._id,
      entityName: `${assessment.assessmentCode} — ${populated.chemicalId?.name || ''}`,
      summary: `Created risk assessment ${assessment.assessmentCode} (Score ${assessment.riskScore}, ${assessment.riskLevel})`,
      locationId: assessment.locationId,
    });

    res.status(201).json({ assessment: populated });
  })
);

router.put(
  '/:id',
  authenticate,
  requirePermission('risk:write'),
  asyncHandler(async (req, res) => {
    const assessment = await RiskAssessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ message: 'Risk assessment not found.' });
    }

    const before = assessment.toObject();
    const fields = [
      'chemicalId', 'locationId', 'activity', 'exposureRoutes', 'hazardDescription',
      'likelihood', 'severity', 'existingControls', 'recommendedControls', 'requiredPpe',
      'residualLikelihood', 'residualSeverity', 'status', 'notes',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) assessment[f] = req.body[f];
    }
    if (req.body.assessmentDate) assessment.assessmentDate = new Date(req.body.assessmentDate);
    if (req.body.nextReviewDate) assessment.nextReviewDate = new Date(req.body.nextReviewDate);
    assessment.assessedBy = req.user._id;
    await assessment.save();

    if (assessment.status !== 'Archived') {
      await Chemical.findByIdAndUpdate(assessment.chemicalId, {
        riskLevel: assessment.riskLevel,
      });
    }

    const populated = await RiskAssessment.findById(assessment._id)
      .populate('chemicalId', 'name casNumber hazardClass signalWord ghsPictograms riskLevel')
      .populate('locationId', 'name code building floor')
      .populate('assessedBy', 'fullName email');

    const changes = diffFields(before, assessment.toObject(), [
      'likelihood', 'severity', 'riskScore', 'riskLevel', 'residualLevel', 'status',
    ]);

    await logAudit({
      req,
      action: 'UPDATE',
      entityType: 'RiskAssessment',
      entityId: assessment._id,
      entityName: `${assessment.assessmentCode} — ${populated.chemicalId?.name || ''}`,
      summary: `Updated risk assessment ${assessment.assessmentCode} (${assessment.riskLevel}, score ${assessment.riskScore})`,
      changes,
      locationId: assessment.locationId,
    });

    res.json({ assessment: populated });
  })
);

router.delete(
  '/:id',
  authenticate,
  requirePermission('risk:delete'),
  asyncHandler(async (req, res) => {
    const assessment = await RiskAssessment.findByIdAndDelete(req.params.id);
    if (!assessment) {
      return res.status(404).json({ message: 'Risk assessment not found.' });
    }

    await logAudit({
      req,
      action: 'DELETE',
      entityType: 'RiskAssessment',
      entityId: assessment._id,
      entityName: assessment.assessmentCode,
      summary: `Deleted risk assessment ${assessment.assessmentCode}`,
      locationId: assessment.locationId,
    });

    res.json({ message: 'Risk assessment deleted successfully.' });
  })
);

export default router;
