import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import Location from '../models/Location.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { logAudit, diffFields } from '../utils/audit.js';
import { escapeRegex } from '../utils/risk.js';

const router = express.Router();

// --- Users ---
router.get(
  '/users',
  authenticate,
  requirePermission('admin:read'),
  asyncHandler(async (_req, res) => {
    const users = await User.find()
      .select('-passwordHash')
      .populate('organizationId', 'name code')
      .populate('locationId', 'name code building')
      .sort({ fullName: 1 });
    res.json({ users });
  })
);

router.post(
  '/users',
  authenticate,
  requirePermission('admin:write'),
  asyncHandler(async (req, res) => {
    const { fullName, email, password, role, jobTitle, department, organizationId, locationId, isActive } = req.body || {};
    if (!fullName || !email || !password || String(password).length < 8) {
      return res.status(400).json({ message: 'Full name, email, and password (min 8 chars) are required.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      fullName,
      email: String(email).toLowerCase().trim(),
      passwordHash,
      role: role || 'viewer',
      jobTitle: jobTitle || '',
      department: department || '',
      organizationId: organizationId || null,
      locationId: locationId || null,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    const populated = await User.findById(user._id)
      .select('-passwordHash')
      .populate('organizationId', 'name code')
      .populate('locationId', 'name code building');

    await logAudit({
      req,
      action: 'CREATE',
      entityType: 'User',
      entityId: user._id,
      entityName: `${user.fullName} (${user.email})`,
      summary: `Created user ${user.fullName} with role ${user.role}`,
    });

    res.status(201).json({ user: populated });
  })
);

router.put(
  '/users/:id',
  authenticate,
  requirePermission('admin:write'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const before = user.toSafeJSON();
    const fields = ['fullName', 'email', 'role', 'jobTitle', 'department', 'isActive'];
    for (const f of fields) {
      if (req.body[f] !== undefined) user[f] = req.body[f];
    }
    if (req.body.organizationId !== undefined) user.organizationId = req.body.organizationId || null;
    if (req.body.locationId !== undefined) user.locationId = req.body.locationId || null;
    if (req.body.password && String(req.body.password).length >= 8) {
      user.passwordHash = await bcrypt.hash(req.body.password, 10);
    }

    await user.save();

    const populated = await User.findById(user._id)
      .select('-passwordHash')
      .populate('organizationId', 'name code')
      .populate('locationId', 'name code building');

    await logAudit({
      req,
      action: 'UPDATE',
      entityType: 'User',
      entityId: user._id,
      entityName: `${user.fullName} (${user.email})`,
      summary: `Updated user ${user.fullName} (${user.role})`,
      changes: diffFields(before, user.toSafeJSON(), ['fullName', 'email', 'role', 'department', 'isActive']),
    });

    res.json({ user: populated });
  })
);

router.delete(
  '/users/:id',
  authenticate,
  requirePermission('admin:write'),
  asyncHandler(async (req, res) => {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot delete your own active admin account.' });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    await logAudit({
      req,
      action: 'DELETE',
      entityType: 'User',
      entityId: user._id,
      entityName: `${user.fullName} (${user.email})`,
      summary: `Removed user account ${user.email}`,
    });

    res.json({ message: 'User deleted successfully.' });
  })
);

// --- Organizations ---
router.get(
  '/organizations',
  authenticate,
  requirePermission('dashboard:read'),
  asyncHandler(async (_req, res) => {
    const organizations = await Organization.find().sort({ name: 1 });
    res.json({ organizations });
  })
);

router.post(
  '/organizations',
  authenticate,
  requirePermission('admin:write'),
  asyncHandler(async (req, res) => {
    const org = await Organization.create(req.body);
    await logAudit({
      req,
      action: 'CREATE',
      entityType: 'Organization',
      entityId: org._id,
      entityName: `${org.code} — ${org.name}`,
      summary: `Created organization ${org.name} (${org.code})`,
    });
    res.status(201).json({ organization: org });
  })
);

router.put(
  '/organizations/:id',
  authenticate,
  requirePermission('admin:write'),
  asyncHandler(async (req, res) => {
    const org = await Organization.findById(req.params.id);
    if (!org) return res.status(404).json({ message: 'Organization not found.' });
    const before = org.toObject();
    Object.assign(org, req.body);
    await org.save();
    await logAudit({
      req,
      action: 'UPDATE',
      entityType: 'Organization',
      entityId: org._id,
      entityName: `${org.code} — ${org.name}`,
      summary: `Updated organization ${org.name}`,
      changes: diffFields(before, org.toObject(), ['name', 'code', 'industry', 'isActive']),
    });
    res.json({ organization: org });
  })
);

router.delete(
  '/organizations/:id',
  authenticate,
  requirePermission('admin:write'),
  asyncHandler(async (req, res) => {
    const linkedLocations = await Location.countDocuments({ organizationId: req.params.id });
    if (linkedLocations > 0) {
      return res.status(400).json({ message: `Cannot delete organization with ${linkedLocations} linked location(s).` });
    }
    const org = await Organization.findByIdAndDelete(req.params.id);
    if (!org) return res.status(404).json({ message: 'Organization not found.' });
    await logAudit({
      req,
      action: 'DELETE',
      entityType: 'Organization',
      entityId: org._id,
      entityName: `${org.code} — ${org.name}`,
      summary: `Deleted organization ${org.name}`,
    });
    res.json({ message: 'Organization deleted.' });
  })
);

// --- Locations ---
router.get(
  '/locations',
  authenticate,
  requirePermission('dashboard:read'),
  asyncHandler(async (_req, res) => {
    const locations = await Location.find()
      .populate('organizationId', 'name code')
      .sort({ name: 1 });
    res.json({ locations });
  })
);

router.post(
  '/locations',
  authenticate,
  requirePermission('admin:write'),
  asyncHandler(async (req, res) => {
    const location = await Location.create(req.body);
    const populated = await Location.findById(location._id).populate('organizationId', 'name code');
    await logAudit({
      req,
      action: 'CREATE',
      entityType: 'Location',
      entityId: location._id,
      entityName: `${location.code} — ${location.name}`,
      summary: `Added location ${location.name} (${location.code})`,
      locationId: location._id,
    });
    res.status(201).json({ location: populated });
  })
);

router.put(
  '/locations/:id',
  authenticate,
  requirePermission('admin:write'),
  asyncHandler(async (req, res) => {
    const location = await Location.findById(req.params.id);
    if (!location) return res.status(404).json({ message: 'Location not found.' });
    const before = location.toObject();
    Object.assign(location, req.body);
    await location.save();
    const populated = await Location.findById(location._id).populate('organizationId', 'name code');
    await logAudit({
      req,
      action: 'UPDATE',
      entityType: 'Location',
      entityId: location._id,
      entityName: `${location.code} — ${location.name}`,
      summary: `Updated location ${location.name}`,
      changes: diffFields(before, location.toObject(), ['name', 'code', 'building', 'floor', 'locationType', 'isActive']),
      locationId: location._id,
    });
    res.json({ location: populated });
  })
);

router.delete(
  '/locations/:id',
  authenticate,
  requirePermission('admin:write'),
  asyncHandler(async (req, res) => {
    const location = await Location.findByIdAndDelete(req.params.id);
    if (!location) return res.status(404).json({ message: 'Location not found.' });
    await logAudit({
      req,
      action: 'DELETE',
      entityType: 'Location',
      entityId: location._id,
      entityName: `${location.code} — ${location.name}`,
      summary: `Deleted location ${location.name} (${location.code})`,
    });
    res.json({ message: 'Location deleted.' });
  })
);

// --- Audit Logs ---
router.get(
  '/audit-logs',
  authenticate,
  requirePermission('audit:read'),
  asyncHandler(async (req, res) => {
    const { action = 'all', entityType = 'all', search = '', limit = 150 } = req.query;
    const filter = {};
    if (action && action !== 'all') filter.action = action;
    if (entityType && entityType !== 'all') filter.entityType = entityType;
    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ actorName: rx }, { actorEmail: rx }, { entityName: rx }, { summary: rx }];
    }

    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(500, Math.max(10, Number(limit) || 150)));

    res.json({ logs, total: logs.length });
  })
);

export default router;
