import express from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Chemical from '../models/Chemical.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { logAudit } from '../utils/audit.js';
import { escapeRegex } from '../utils/risk.js';

const router = express.Router();

router.get(
  '/chemicals',
  authenticate,
  requirePermission('qr:read'),
  asyncHandler(async (req, res) => {
    const { search = '', locationId = 'all', riskLevel = 'all' } = req.query;
    const filter = {};

    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: rx }, { casNumber: rx }, { qrCodeToken: rx }, { internalCode: rx }];
    }
    if (locationId && locationId !== 'all' && mongoose.Types.ObjectId.isValid(locationId)) {
      filter.locationId = locationId;
    }
    if (riskLevel && riskLevel !== 'all') {
      filter.riskLevel = riskLevel;
    }

    const chemicals = await Chemical.find(filter)
      .populate('locationId', 'name code building floor zone')
      .populate('sdsId', 'documentNumber version reviewStatus')
      .sort({ name: 1 })
      .select('name casNumber formula internalCode riskLevel signalWord ghsPictograms availabilityStatus quantity unit qrCodeToken storageArea locationId sdsId');

    res.json({ chemicals, total: chemicals.length });
  })
);

router.post(
  '/regenerate/:id',
  authenticate,
  requirePermission('qr:manage'),
  asyncHandler(async (req, res) => {
    const chemical = await Chemical.findById(req.params.id);
    if (!chemical) {
      return res.status(404).json({ message: 'Chemical not found.' });
    }

    const oldToken = chemical.qrCodeToken;
    chemical.qrCodeToken = `CHM-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    await chemical.save();

    await logAudit({
      req,
      action: 'REGENERATE',
      entityType: 'ChemicalQR',
      entityId: chemical._id,
      entityName: chemical.name,
      summary: `Regenerated QR token for ${chemical.name}`,
      changes: { qrCodeToken: { from: oldToken, to: chemical.qrCodeToken } },
      locationId: chemical.locationId,
    });

    res.json({ chemical });
  })
);

export default router;
