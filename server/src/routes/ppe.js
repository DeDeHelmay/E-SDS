import express from 'express';
import mongoose from 'mongoose';
import PpeItem from '../models/PpeItem.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { logAudit, diffFields } from '../utils/audit.js';
import { escapeRegex } from '../utils/risk.js';

const router = express.Router();

router.get(
  '/',
  authenticate,
  requirePermission('ppe:read'),
  asyncHandler(async (req, res) => {
    const { search = '', locationId = 'all', category = 'all', stockStatus = 'all', evaluationStatus = 'all' } = req.query;
    const filter = {};

    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: rx }, { sku: rx }, { standard: rx }, { manufacturer: rx }];
    }
    if (locationId && locationId !== 'all' && mongoose.Types.ObjectId.isValid(locationId)) {
      filter.locationId = locationId;
    }
    if (category && category !== 'all') filter.category = category;
    if (stockStatus && stockStatus !== 'all') filter.stockStatus = stockStatus;
    if (evaluationStatus && evaluationStatus !== 'all') filter.evaluationStatus = evaluationStatus;

    const items = await PpeItem.find(filter)
      .populate('locationId', 'name code building')
      .populate('assignedChemicals', 'name casNumber riskLevel')
      .sort({ name: 1 });

    const summary = {
      total: items.length,
      inStock: items.filter((i) => i.stockStatus === 'In Stock').length,
      lowStock: items.filter((i) => i.stockStatus === 'Low Stock').length,
      outOfStock: items.filter((i) => i.stockStatus === 'Out of Stock').length,
      actionRequired: items.filter((i) => i.evaluationStatus === 'Action Required').length,
      compliant: items.filter((i) => i.evaluationStatus === 'Compliant').length,
    };

    res.json({ items, summary });
  })
);

router.post(
  '/',
  authenticate,
  requirePermission('ppe:write'),
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const item = await PpeItem.create({
      name: body.name,
      sku: body.sku || `PPE-${Date.now().toString().slice(-5)}`,
      category: body.category,
      standard: body.standard || '',
      manufacturer: body.manufacturer || '',
      locationId: body.locationId,
      stockQty: Number(body.stockQty) || 0,
      reorderLevel: Number(body.reorderLevel) || 10,
      unit: body.unit || 'pcs',
      condition: body.condition || 'Good',
      expirationDate: body.expirationDate ? new Date(body.expirationDate) : null,
      linkedHazards: Array.isArray(body.linkedHazards) ? body.linkedHazards : [],
      assignedChemicals: Array.isArray(body.assignedChemicals) ? body.assignedChemicals : [],
      evaluationStatus: body.evaluationStatus || 'Compliant',
      evaluationNotes: body.evaluationNotes || '',
    });

    const populated = await PpeItem.findById(item._id)
      .populate('locationId', 'name code building')
      .populate('assignedChemicals', 'name casNumber riskLevel');

    await logAudit({
      req,
      action: 'CREATE',
      entityType: 'PpeItem',
      entityId: item._id,
      entityName: `${item.sku} — ${item.name}`,
      summary: `Added PPE item ${item.name} (${item.stockQty} ${item.unit})`,
      locationId: item.locationId,
    });

    res.status(201).json({ item: populated });
  })
);

router.put(
  '/:id',
  authenticate,
  requirePermission('ppe:write'),
  asyncHandler(async (req, res) => {
    const item = await PpeItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'PPE item not found.' });
    }

    const before = item.toObject();
    const fields = [
      'name', 'sku', 'category', 'standard', 'manufacturer', 'locationId',
      'stockQty', 'reorderLevel', 'unit', 'condition', 'linkedHazards',
      'assignedChemicals', 'evaluationStatus', 'evaluationNotes',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) item[f] = req.body[f];
    }
    if (req.body.expirationDate !== undefined) {
      item.expirationDate = req.body.expirationDate ? new Date(req.body.expirationDate) : null;
    }
    await item.save();

    const populated = await PpeItem.findById(item._id)
      .populate('locationId', 'name code building')
      .populate('assignedChemicals', 'name casNumber riskLevel');

    await logAudit({
      req,
      action: 'UPDATE',
      entityType: 'PpeItem',
      entityId: item._id,
      entityName: `${item.sku} — ${item.name}`,
      summary: `Updated PPE item ${item.name}`,
      changes: diffFields(before, item.toObject(), ['stockQty', 'reorderLevel', 'condition', 'stockStatus', 'evaluationStatus']),
      locationId: item.locationId,
    });

    res.json({ item: populated });
  })
);

router.patch(
  '/:id/evaluate',
  authenticate,
  requirePermission('ppe:evaluate'),
  asyncHandler(async (req, res) => {
    const item = await PpeItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'PPE item not found.' });
    }

    const { condition, evaluationStatus, stockQty, notes } = req.body || {};
    if (condition) item.condition = condition;
    if (evaluationStatus) item.evaluationStatus = evaluationStatus;
    if (stockQty !== undefined && stockQty !== '') item.stockQty = Math.max(0, Number(stockQty));
    item.evaluationNotes = notes || '';
    item.lastEvaluatedAt = new Date();
    item.lastEvaluatedBy = req.user.fullName;

    item.evaluationHistory.unshift({
      evaluatedAt: item.lastEvaluatedAt,
      evaluatedBy: req.user.fullName,
      condition: item.condition,
      status: item.evaluationStatus,
      stockChecked: item.stockQty,
      notes: item.evaluationNotes,
    });
    if (item.evaluationHistory.length > 20) {
      item.evaluationHistory = item.evaluationHistory.slice(0, 20);
    }

    await item.save();

    const populated = await PpeItem.findById(item._id)
      .populate('locationId', 'name code building')
      .populate('assignedChemicals', 'name casNumber riskLevel');

    await logAudit({
      req,
      action: 'EVALUATE',
      entityType: 'PpeItem',
      entityId: item._id,
      entityName: `${item.sku} — ${item.name}`,
      summary: `Evaluated PPE ${item.name}: ${item.evaluationStatus}, condition ${item.condition}, qty ${item.stockQty}`,
      locationId: item.locationId,
    });

    res.json({ item: populated });
  })
);

router.delete(
  '/:id',
  authenticate,
  requirePermission('ppe:delete'),
  asyncHandler(async (req, res) => {
    const item = await PpeItem.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'PPE item not found.' });
    }

    await logAudit({
      req,
      action: 'DELETE',
      entityType: 'PpeItem',
      entityId: item._id,
      entityName: `${item.sku} — ${item.name}`,
      summary: `Deleted PPE item ${item.name} (${item.sku})`,
      locationId: item.locationId,
    });

    res.json({ message: 'PPE item deleted successfully.' });
  })
);

export default router;
