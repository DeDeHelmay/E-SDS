import express from 'express';
import mongoose from 'mongoose';
import HygieneReading from '../models/HygieneReading.js';
import ExposureReport from '../models/ExposureReport.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { logAudit, diffFields } from '../utils/audit.js';
import { escapeRegex } from '../utils/risk.js';

const router = express.Router();

// --- Air Quality Monitoring Readings ---
router.get(
  '/readings',
  authenticate,
  requirePermission('hygiene:read'),
  asyncHandler(async (req, res) => {
    const { locationId = 'all', sourceType = 'all', status = 'all', search = '' } = req.query;
    const filter = {};

    if (locationId && locationId !== 'all' && mongoose.Types.ObjectId.isValid(locationId)) {
      filter.locationId = locationId;
    }
    if (sourceType && sourceType !== 'all') {
      filter.sourceType = sourceType;
    }
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ parameter: rx }, { sensorId: rx }, { zone: rx }, { sampledBy: rx }];
    }

    const readings = await HygieneReading.find(filter)
      .populate('locationId', 'name code building')
      .populate('chemicalId', 'name casNumber')
      .sort({ recordedAt: -1 });

    const summary = {
      total: readings.length,
      normal: readings.filter((r) => r.status === 'Normal').length,
      warning: readings.filter((r) => r.status === 'Warning').length,
      exceedance: readings.filter((r) => r.status === 'Exceedance').length,
      bySource: ['Sensor', 'Personal Air Sampling', 'PID', 'Laboratory'].map((s) => ({
        source: s,
        count: readings.filter((r) => r.sourceType === s).length,
      })),
    };

    res.json({ readings, summary });
  })
);

router.post(
  '/readings',
  authenticate,
  requirePermission('hygiene:write'),
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const oelLimit = Number(body.oelLimit) || 10;
    const reading = await HygieneReading.create({
      locationId: body.locationId,
      chemicalId: body.chemicalId || null,
      sourceType: body.sourceType,
      parameter: body.parameter,
      sensorId: body.sensorId || '',
      zone: body.zone || '',
      value: Number(body.value),
      unit: body.unit || 'ppm',
      oelLimit,
      actionLevel: body.actionLevel ? Number(body.actionLevel) : Number((oelLimit * 0.5).toFixed(2)),
      sampledBy: body.sampledBy || req.user.fullName,
      recordedAt: body.recordedAt ? new Date(body.recordedAt) : new Date(),
      notes: body.notes || '',
      createdBy: req.user._id,
    });

    const populated = await HygieneReading.findById(reading._id)
      .populate('locationId', 'name code building')
      .populate('chemicalId', 'name casNumber');

    await logAudit({
      req,
      action: 'CREATE',
      entityType: 'HygieneReading',
      entityId: reading._id,
      entityName: `${reading.parameter} (${reading.sourceType})`,
      summary: `Logged ${reading.sourceType} reading: ${reading.parameter} = ${reading.value} ${reading.unit} (${reading.status})`,
      locationId: reading.locationId,
    });

    res.status(201).json({ reading: populated });
  })
);

router.put(
  '/readings/:id',
  authenticate,
  requirePermission('hygiene:write'),
  asyncHandler(async (req, res) => {
    const reading = await HygieneReading.findById(req.params.id);
    if (!reading) {
      return res.status(404).json({ message: 'Hygiene reading not found.' });
    }

    const before = reading.toObject();
    const fields = ['locationId', 'chemicalId', 'sourceType', 'parameter', 'sensorId', 'zone', 'value', 'unit', 'oelLimit', 'actionLevel', 'sampledBy', 'notes'];
    for (const f of fields) {
      if (req.body[f] !== undefined) reading[f] = req.body[f] === '' && f === 'chemicalId' ? null : req.body[f];
    }
    if (req.body.recordedAt) reading.recordedAt = new Date(req.body.recordedAt);
    await reading.save();

    const populated = await HygieneReading.findById(reading._id)
      .populate('locationId', 'name code building')
      .populate('chemicalId', 'name casNumber');

    await logAudit({
      req,
      action: 'UPDATE',
      entityType: 'HygieneReading',
      entityId: reading._id,
      entityName: `${reading.parameter} (${reading.sourceType})`,
      summary: `Updated hygiene reading ${reading.parameter}: ${reading.value} ${reading.unit}`,
      changes: diffFields(before, reading.toObject(), ['value', 'oelLimit', 'status', 'sourceType']),
      locationId: reading.locationId,
    });

    res.json({ reading: populated });
  })
);

router.delete(
  '/readings/:id',
  authenticate,
  requirePermission('hygiene:delete'),
  asyncHandler(async (req, res) => {
    const reading = await HygieneReading.findByIdAndDelete(req.params.id);
    if (!reading) {
      return res.status(404).json({ message: 'Hygiene reading not found.' });
    }

    await logAudit({
      req,
      action: 'DELETE',
      entityType: 'HygieneReading',
      entityId: reading._id,
      entityName: reading.parameter,
      summary: `Deleted hygiene reading ${reading.parameter} (${reading.value} ${reading.unit})`,
      locationId: reading.locationId,
    });

    res.json({ message: 'Hygiene reading deleted.' });
  })
);

// --- Exposure Reports & Reviews ---
router.get(
  '/exposures',
  authenticate,
  requirePermission('hygiene:read'),
  asyncHandler(async (req, res) => {
    const { locationId = 'all', status = 'all', severity = 'all' } = req.query;
    const filter = {};
    if (locationId && locationId !== 'all' && mongoose.Types.ObjectId.isValid(locationId)) {
      filter.locationId = locationId;
    }
    if (status && status !== 'all') filter.status = status;
    if (severity && severity !== 'all') filter.severity = severity;

    const exposures = await ExposureReport.find(filter)
      .populate('locationId', 'name code building')
      .populate('chemicalId', 'name casNumber riskLevel')
      .populate('reportedBy', 'fullName email')
      .populate('reviewedBy', 'fullName email')
      .sort({ dateOccurred: -1 });

    res.json({ exposures, total: exposures.length });
  })
);

router.post(
  '/exposures',
  authenticate,
  requirePermission('exposure:report'),
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const report = await ExposureReport.create({
      reportCode: body.reportCode || `EXP-${Date.now().toString().slice(-6)}`,
      chemicalId: body.chemicalId || null,
      chemicalName: body.chemicalName || '',
      locationId: body.locationId,
      affectedPerson: body.affectedPerson,
      department: body.department || '',
      exposureType: body.exposureType,
      durationMinutes: Number(body.durationMinutes) || 0,
      severity: body.severity || 'Moderate',
      dateOccurred: body.dateOccurred ? new Date(body.dateOccurred) : new Date(),
      symptoms: body.symptoms || '',
      immediateAction: body.immediateAction || '',
      medicalFollowUp: Boolean(body.medicalFollowUp),
      status: 'Open',
      reportedBy: req.user._id,
    });

    const populated = await ExposureReport.findById(report._id)
      .populate('locationId', 'name code building')
      .populate('chemicalId', 'name casNumber riskLevel')
      .populate('reportedBy', 'fullName email');

    await logAudit({
      req,
      action: 'CREATE',
      entityType: 'ExposureReport',
      entityId: report._id,
      entityName: report.reportCode,
      summary: `Reported ${report.severity} ${report.exposureType} exposure (${report.reportCode})`,
      locationId: report.locationId,
    });

    res.status(201).json({ exposure: populated });
  })
);

router.patch(
  '/exposures/:id/review',
  authenticate,
  requirePermission('exposure:review'),
  asyncHandler(async (req, res) => {
    const report = await ExposureReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Exposure report not found.' });
    }

    const prevStatus = report.status;
    if (req.body.status) report.status = req.body.status;
    if (req.body.severity) report.severity = req.body.severity;
    if (req.body.reviewerNotes !== undefined) report.reviewerNotes = req.body.reviewerNotes;
    if (req.body.medicalFollowUp !== undefined) report.medicalFollowUp = Boolean(req.body.medicalFollowUp);
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();
    await report.save();

    const populated = await ExposureReport.findById(report._id)
      .populate('locationId', 'name code building')
      .populate('chemicalId', 'name casNumber riskLevel')
      .populate('reportedBy', 'fullName email')
      .populate('reviewedBy', 'fullName email');

    await logAudit({
      req,
      action: 'REVIEW',
      entityType: 'ExposureReport',
      entityId: report._id,
      entityName: report.reportCode,
      summary: `Reviewed exposure report ${report.reportCode}: ${prevStatus} -> ${report.status}`,
      changes: { status: { from: prevStatus, to: report.status } },
      locationId: report.locationId,
    });

    res.json({ exposure: populated });
  })
);

export default router;
