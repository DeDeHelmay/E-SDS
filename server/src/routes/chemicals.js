import express from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Chemical from '../models/Chemical.js';
import SdsDocument from '../models/SdsDocument.js';
import RiskAssessment from '../models/RiskAssessment.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { logAudit, diffFields } from '../utils/audit.js';
import { escapeRegex } from '../utils/risk.js';

const router = express.Router();

// Public/token-based lookup used when scanning a QR code on a chemical container
router.get(
  '/by-qr/:token',
  asyncHandler(async (req, res) => {
    const token = String(req.params.token || '').trim().toUpperCase();
    const chemical = await Chemical.findOne({ qrCodeToken: token })
      .populate('locationId', 'name code building floor zone locationType safetyContact')
      .populate('sdsId', 'title documentNumber version revisionDate nextReviewDate reviewStatus fileName originalFileName externalUrl sections ghsPictograms signalWord');

    if (!chemical) {
      return res.status(404).json({ message: 'No chemical found for this QR code.' });
    }

    const latestRisk = await RiskAssessment.findOne({ chemicalId: chemical._id, status: { $ne: 'Archived' } })
      .sort({ assessmentDate: -1 })
      .select('assessmentCode riskScore riskLevel residualLevel existingControls recommendedControls requiredPpe exposureRoutes nextReviewDate');

    res.json({ chemical, latestRisk });
  })
);

router.get(
  '/',
  authenticate,
  requirePermission('chemical:read'),
  asyncHandler(async (req, res) => {
    const {
      search = '',
      locationId = 'all',
      availability = 'all',
      riskLevel = 'all',
      sortBy = 'name',
      sortDir = 'asc',
    } = req.query;

    const filter = {};

    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { name: rx },
        { casNumber: rx },
        { formula: rx },
        { internalCode: rx },
        { supplier: rx },
        { synonyms: rx },
      ];
    }

    if (locationId && locationId !== 'all' && mongoose.Types.ObjectId.isValid(locationId)) {
      filter.locationId = locationId;
    }

    if (availability === 'available') {
      filter.isAvailable = true;
    } else if (availability === 'unavailable') {
      filter.isAvailable = false;
    } else if (['Available', 'Low Stock', 'Out of Stock', 'Quarantined'].includes(availability)) {
      filter.availabilityStatus = availability;
    }

    if (riskLevel && riskLevel !== 'all') {
      filter.riskLevel = riskLevel;
    }

    const allowedSorts = ['name', 'casNumber', 'quantity', 'riskLevel', 'availabilityStatus', 'updatedAt'];
    const sortField = allowedSorts.includes(sortBy) ? sortBy : 'name';
    const sortDirection = sortDir === 'desc' ? -1 : 1;

    const chemicals = await Chemical.find(filter)
      .populate('locationId', 'name code building floor zone locationType')
      .populate('sdsId', 'title documentNumber version reviewStatus revisionDate nextReviewDate fileName')
      .sort({ [sortField]: sortDirection });

    res.json({ chemicals, total: chemicals.length });
  })
);

router.get(
  '/:id',
  authenticate,
  requirePermission('chemical:read'),
  asyncHandler(async (req, res) => {
    const chemical = await Chemical.findById(req.params.id)
      .populate('locationId', 'name code building floor zone locationType safetyContact')
      .populate('sdsId');

    if (!chemical) {
      return res.status(404).json({ message: 'Chemical not found.' });
    }

    const [sdsDocuments, riskAssessments] = await Promise.all([
      SdsDocument.find({ $or: [{ chemicalId: chemical._id }, { casNumber: chemical.casNumber }] })
        .sort({ revisionDate: -1 }),
      RiskAssessment.find({ chemicalId: chemical._id }).sort({ assessmentDate: -1 }),
    ]);

    res.json({ chemical, sdsDocuments, riskAssessments });
  })
);

router.post(
  '/',
  authenticate,
  requirePermission('chemical:write'),
  asyncHandler(async (req, res) => {
    const payload = { ...req.body, updatedBy: req.user._id };
    if (!payload.qrCodeToken) {
      payload.qrCodeToken = `CHM-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    }

    const chemical = await Chemical.create(payload);
    const populated = await Chemical.findById(chemical._id)
      .populate('locationId', 'name code building floor zone')
      .populate('sdsId', 'title documentNumber version reviewStatus');

    await logAudit({
      req,
      action: 'CREATE',
      entityType: 'Chemical',
      entityId: chemical._id,
      entityName: `${chemical.name} (${chemical.casNumber})`,
      summary: `Added chemical ${chemical.name} (CAS ${chemical.casNumber}) to inventory`,
      locationId: chemical.locationId,
    });

    res.status(201).json({ chemical: populated });
  })
);

router.put(
  '/:id',
  authenticate,
  requirePermission('chemical:write'),
  asyncHandler(async (req, res) => {
    const existing = await Chemical.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Chemical not found.' });
    }

    const before = existing.toObject();
    const updatable = [
      'name', 'casNumber', 'formula', 'synonyms', 'supplier', 'internalCode',
      'category', 'physicalState', 'locationId', 'storageArea', 'storageConditions',
      'quantity', 'unit', 'minThreshold', 'availabilityStatus', 'hazardClass',
      'signalWord', 'ghsPictograms', 'hazardStatements', 'riskLevel', 'nfpa',
      'requiredPpe', 'sdsId', 'notes',
    ];

    for (const key of updatable) {
      if (req.body[key] !== undefined) {
        existing[key] = req.body[key];
      }
    }
    if (req.body.availabilityStatus === 'Quarantined') {
      existing.isAvailable = false;
    } else if (existing.availabilityStatus === 'Quarantined' && req.body.availabilityStatus && req.body.availabilityStatus !== 'Quarantined') {
      existing.availabilityStatus = req.body.availabilityStatus;
    }
    existing.updatedBy = req.user._id;
    await existing.save();

    const populated = await Chemical.findById(existing._id)
      .populate('locationId', 'name code building floor zone')
      .populate('sdsId', 'title documentNumber version reviewStatus');

    const changes = diffFields(before, existing.toObject(), [
      'name', 'casNumber', 'locationId', 'quantity', 'unit', 'availabilityStatus', 'riskLevel', 'hazardClass',
    ]);

    await logAudit({
      req,
      action: 'UPDATE',
      entityType: 'Chemical',
      entityId: existing._id,
      entityName: `${existing.name} (${existing.casNumber})`,
      summary: `Updated chemical ${existing.name}`,
      changes,
      locationId: existing.locationId,
    });

    res.json({ chemical: populated });
  })
);

router.delete(
  '/:id',
  authenticate,
  requirePermission('chemical:delete'),
  asyncHandler(async (req, res) => {
    const chemical = await Chemical.findByIdAndDelete(req.params.id);
    if (!chemical) {
      return res.status(404).json({ message: 'Chemical not found.' });
    }

    await logAudit({
      req,
      action: 'DELETE',
      entityType: 'Chemical',
      entityId: chemical._id,
      entityName: `${chemical.name} (${chemical.casNumber})`,
      summary: `Deleted chemical ${chemical.name} (CAS ${chemical.casNumber})`,
      locationId: chemical.locationId,
    });

    res.json({ message: 'Chemical deleted successfully.' });
  })
);

export default router;
