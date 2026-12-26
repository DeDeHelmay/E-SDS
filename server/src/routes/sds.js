import express from 'express';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import SdsDocument from '../models/SdsDocument.js';
import Chemical from '../models/Chemical.js';
import { authenticate, hasPermission, requirePermission } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { uploadSdsPdf } from '../middleware/upload.js';
import { logAudit, diffFields } from '../utils/audit.js';
import { escapeRegex } from '../utils/risk.js';

const router = express.Router();

function parseJsonArray(val, fallback = []) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return val.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return fallback;
}

router.get(
  '/',
  authenticate,
  requirePermission('sds:read'),
  asyncHandler(async (req, res) => {
    const { search = '', reviewStatus = 'all', locationId = 'all' } = req.query;
    const filter = {};

    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { title: rx },
        { documentNumber: rx },
        { chemicalName: rx },
        { casNumber: rx },
        { supplier: rx },
      ];
    }

    if (reviewStatus && reviewStatus !== 'all') {
      filter.reviewStatus = reviewStatus;
    }

    if (locationId && locationId !== 'all' && mongoose.Types.ObjectId.isValid(locationId)) {
      filter.locationIds = locationId;
    }

    const documents = await SdsDocument.find(filter)
      .populate('chemicalId', 'name casNumber riskLevel')
      .populate('locationIds', 'name code')
      .populate('uploadedBy', 'fullName email')
      .populate('reviewedBy', 'fullName email')
      .sort({ nextReviewDate: 1, title: 1 });

    res.json({ documents, total: documents.length });
  })
);

router.get(
  '/:id',
  authenticate,
  requirePermission('sds:read'),
  asyncHandler(async (req, res) => {
    const doc = await SdsDocument.findById(req.params.id)
      .populate('chemicalId', 'name casNumber riskLevel locationId')
      .populate('locationIds', 'name code building')
      .populate('uploadedBy', 'fullName email')
      .populate('reviewedBy', 'fullName email');

    if (!doc) {
      return res.status(404).json({ message: 'SDS document not found.' });
    }
    res.json({ document: doc });
  })
);

// Download PDF file (if attached)
router.get(
  '/:id/download',
  asyncHandler(async (req, res) => {
    const doc = await SdsDocument.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'SDS document not found.' });
    }
    if (!doc.filePath || !fs.existsSync(doc.filePath)) {
      return res.status(404).json({ message: 'No PDF file is attached to this SDS record yet.' });
    }
    const downloadName = doc.originalFileName || `${doc.documentNumber}.pdf`;
    res.download(path.resolve(doc.filePath), downloadName);
  })
);

router.post(
  '/',
  authenticate,
  requirePermission('sds:write'),
  uploadSdsPdf.single('file'),
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const canApprove = hasPermission(req.user, 'sds:review');
    const reviewStatus = canApprove && body.reviewStatus ? body.reviewStatus : 'Needs Review';

    const revisionDate = body.revisionDate ? new Date(body.revisionDate) : new Date();
    const nextReviewDate = body.nextReviewDate
      ? new Date(body.nextReviewDate)
      : new Date(new Date(revisionDate).setFullYear(revisionDate.getFullYear() + 3));

    const doc = await SdsDocument.create({
      title: body.title,
      documentNumber: body.documentNumber || `SDS-${Date.now().toString().slice(-6)}`,
      chemicalId: body.chemicalId || null,
      chemicalName: body.chemicalName,
      casNumber: body.casNumber,
      supplier: body.supplier || '',
      version: body.version || '1.0',
      language: body.language || 'English',
      revisionDate,
      nextReviewDate,
      reviewStatus,
      signalWord: body.signalWord || 'Warning',
      ghsPictograms: parseJsonArray(body.ghsPictograms),
      locationIds: parseJsonArray(body.locationIds),
      externalUrl: body.externalUrl || '',
      sections: parseJsonArray(body.sections),
      reviewNotes: body.reviewNotes || '',
      fileName: req.file?.filename || '',
      originalFileName: req.file?.originalname || '',
      fileSize: req.file?.size || 0,
      mimeType: req.file?.mimetype || '',
      filePath: req.file?.path || '',
      uploadedBy: req.user._id,
      reviewedBy: reviewStatus === 'Approved' ? req.user._id : null,
      reviewedAt: reviewStatus === 'Approved' ? new Date() : null,
    });

    if (doc.chemicalId) {
      await Chemical.findByIdAndUpdate(doc.chemicalId, { sdsId: doc._id });
    }

    const populated = await SdsDocument.findById(doc._id)
      .populate('chemicalId', 'name casNumber riskLevel')
      .populate('locationIds', 'name code')
      .populate('uploadedBy', 'fullName email');

    await logAudit({
      req,
      action: 'CREATE',
      entityType: 'SdsDocument',
      entityId: doc._id,
      entityName: `${doc.documentNumber} — ${doc.title}`,
      summary: `Uploaded SDS document ${doc.documentNumber} (${doc.chemicalName} v${doc.version})`,
    });

    res.status(201).json({ document: populated });
  })
);

router.put(
  '/:id',
  authenticate,
  requirePermission('sds:write'),
  uploadSdsPdf.single('file'),
  asyncHandler(async (req, res) => {
    const doc = await SdsDocument.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'SDS document not found.' });
    }

    const before = doc.toObject();
    const body = req.body || {};

    const scalarFields = [
      'title', 'documentNumber', 'chemicalId', 'chemicalName', 'casNumber',
      'supplier', 'version', 'language', 'signalWord', 'externalUrl', 'reviewNotes',
    ];
    for (const f of scalarFields) {
      if (body[f] !== undefined) doc[f] = body[f] === '' && f === 'chemicalId' ? null : body[f];
    }

    if (body.revisionDate) doc.revisionDate = new Date(body.revisionDate);
    if (body.nextReviewDate) doc.nextReviewDate = new Date(body.nextReviewDate);
    if (body.ghsPictograms !== undefined) doc.ghsPictograms = parseJsonArray(body.ghsPictograms);
    if (body.locationIds !== undefined) doc.locationIds = parseJsonArray(body.locationIds);
    if (body.sections !== undefined) doc.sections = parseJsonArray(body.sections);

    if (body.reviewStatus && hasPermission(req.user, 'sds:review')) {
      doc.reviewStatus = body.reviewStatus;
      if (body.reviewStatus === 'Approved') {
        doc.reviewedBy = req.user._id;
        doc.reviewedAt = new Date();
      }
    }

    if (req.file) {
      if (doc.filePath && fs.existsSync(doc.filePath)) {
        fs.unlink(doc.filePath, () => {});
      }
      doc.fileName = req.file.filename;
      doc.originalFileName = req.file.originalname;
      doc.fileSize = req.file.size;
      doc.mimeType = req.file.mimetype;
      doc.filePath = req.file.path;
    }

    await doc.save();

    if (doc.chemicalId) {
      await Chemical.findByIdAndUpdate(doc.chemicalId, { sdsId: doc._id });
    }

    const changes = diffFields(before, doc.toObject(), [
      'title', 'version', 'reviewStatus', 'nextReviewDate', 'chemicalName', 'casNumber',
    ]);

    const populated = await SdsDocument.findById(doc._id)
      .populate('chemicalId', 'name casNumber riskLevel')
      .populate('locationIds', 'name code')
      .populate('uploadedBy', 'fullName email')
      .populate('reviewedBy', 'fullName email');

    await logAudit({
      req,
      action: 'UPDATE',
      entityType: 'SdsDocument',
      entityId: doc._id,
      entityName: `${doc.documentNumber} — ${doc.title}`,
      summary: `Updated SDS document ${doc.documentNumber} (v${doc.version})`,
      changes,
    });

    res.json({ document: populated });
  })
);

router.patch(
  '/:id/review',
  authenticate,
  requirePermission('sds:review'),
  asyncHandler(async (req, res) => {
    const doc = await SdsDocument.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'SDS document not found.' });
    }

    const { reviewStatus, reviewNotes, nextReviewDate } = req.body || {};
    if (!['Approved', 'Needs Review', 'Expired', 'Draft'].includes(reviewStatus)) {
      return res.status(400).json({ message: 'Invalid review status.' });
    }

    const prevStatus = doc.reviewStatus;
    doc.reviewStatus = reviewStatus;
    if (reviewNotes !== undefined) doc.reviewNotes = reviewNotes;
    if (nextReviewDate) {
      doc.nextReviewDate = new Date(nextReviewDate);
    } else if (reviewStatus === 'Approved') {
      const next = new Date();
      next.setFullYear(next.getFullYear() + 3);
      doc.nextReviewDate = next;
    }
    doc.reviewedBy = req.user._id;
    doc.reviewedAt = new Date();
    await doc.save();

    await logAudit({
      req,
      action: 'REVIEW',
      entityType: 'SdsDocument',
      entityId: doc._id,
      entityName: `${doc.documentNumber} — ${doc.title}`,
      summary: `Reviewed SDS ${doc.documentNumber}: ${prevStatus} -> ${reviewStatus}`,
      changes: { reviewStatus: { from: prevStatus, to: reviewStatus } },
    });

    const populated = await SdsDocument.findById(doc._id)
      .populate('chemicalId', 'name casNumber riskLevel')
      .populate('locationIds', 'name code')
      .populate('reviewedBy', 'fullName email');

    res.json({ document: populated });
  })
);

router.delete(
  '/:id',
  authenticate,
  requirePermission('sds:delete'),
  asyncHandler(async (req, res) => {
    const doc = await SdsDocument.findByIdAndDelete(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'SDS document not found.' });
    }

    if (doc.filePath && fs.existsSync(doc.filePath)) {
      fs.unlink(doc.filePath, () => {});
    }

    await Chemical.updateMany({ sdsId: doc._id }, { $set: { sdsId: null } });

    await logAudit({
      req,
      action: 'DELETE',
      entityType: 'SdsDocument',
      entityId: doc._id,
      entityName: `${doc.documentNumber} — ${doc.title}`,
      summary: `Deleted SDS document ${doc.documentNumber}`,
    });

    res.json({ message: 'SDS document deleted successfully.' });
  })
);

export default router;
