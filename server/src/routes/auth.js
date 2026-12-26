import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { authenticate, getEffectivePermissions } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { env } from '../config/env.js';
import { logAudit } from '../utils/audit.js';

const router = express.Router();

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() })
      .select('+passwordHash')
      .populate('organizationId', 'name code')
      .populate('locationId', 'name code building');

    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Invalid credentials or inactive account.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials or inactive account.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = jwt.sign(
      { sub: user._id.toString(), role: user.role },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    const safeUser = user.toSafeJSON();
    safeUser.permissions = getEffectivePermissions(user);

    await logAudit({
      req,
      actor: user,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user._id,
      entityName: user.fullName,
      summary: `${user.fullName} signed in (${user.role})`,
    });

    res.json({ token, user: safeUser });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const safeUser = req.user.toSafeJSON ? req.user.toSafeJSON() : req.user;
    safeUser.permissions = req.userPermissions;
    res.json({ user: safeUser });
  })
);

router.post(
  '/change-password',
  authenticate,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ message: 'Provide current password and a new password (min 8 characters).' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    await logAudit({
      req,
      action: 'UPDATE',
      entityType: 'User',
      entityId: user._id,
      entityName: user.fullName,
      summary: `${user.fullName} updated their password`,
    });

    res.json({ message: 'Password updated successfully.' });
  })
);

export default router;
