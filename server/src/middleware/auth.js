import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';

export const ROLE_PERMISSIONS = {
  admin: [
    'dashboard:read',
    'chemical:read', 'chemical:write', 'chemical:delete',
    'sds:read', 'sds:write', 'sds:review', 'sds:delete',
    'qr:read', 'qr:manage',
    'risk:read', 'risk:write', 'risk:delete',
    'hygiene:read', 'hygiene:write', 'hygiene:delete',
    'exposure:report', 'exposure:review',
    'ppe:read', 'ppe:write', 'ppe:evaluate', 'ppe:delete',
    'report:read', 'report:export',
    'admin:read', 'admin:write', 'audit:read',
  ],
  ehs_manager: [
    'dashboard:read',
    'chemical:read', 'chemical:write', 'chemical:delete',
    'sds:read', 'sds:write', 'sds:review', 'sds:delete',
    'qr:read', 'qr:manage',
    'risk:read', 'risk:write', 'risk:delete',
    'hygiene:read', 'hygiene:write', 'hygiene:delete',
    'exposure:report', 'exposure:review',
    'ppe:read', 'ppe:write', 'ppe:evaluate', 'ppe:delete',
    'report:read', 'report:export',
    'admin:read', 'audit:read',
  ],
  lab_officer: [
    'dashboard:read',
    'chemical:read', 'chemical:write',
    'sds:read', 'sds:write',
    'qr:read',
    'risk:read', 'risk:write',
    'hygiene:read', 'hygiene:write',
    'exposure:report',
    'ppe:read', 'ppe:write',
    'report:read', 'report:export',
  ],
  viewer: [
    'dashboard:read',
    'chemical:read',
    'sds:read',
    'qr:read',
    'risk:read',
    'hygiene:read',
    'exposure:report',
    'ppe:read',
    'report:read',
  ],
};

export function hasPermission(user, permission) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const rolePerms = ROLE_PERMISSIONS[user.role] || [];
  const custom = Array.isArray(user.customPermissions) ? user.customPermissions : [];
  return rolePerms.includes(permission) || custom.includes(permission);
}

export function getEffectivePermissions(user) {
  if (!user) return [];
  const base = ROLE_PERMISSIONS[user.role] || [];
  const custom = Array.isArray(user.customPermissions) ? user.customPermissions : [];
  return Array.from(new Set([...base, ...custom]));
}

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Please sign in.' });
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub)
      .select('-passwordHash')
      .populate('organizationId', 'name code')
      .populate('locationId', 'name code building');

    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Account is inactive or no longer exists.' });
    }

    req.user = user;
    req.userPermissions = getEffectivePermissions(user);
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired session token.' });
  }
}

export function requirePermission(...permissions) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    const allowed = permissions.every((perm) => hasPermission(req.user, perm));
    if (!allowed) {
      return res.status(403).json({
        message: 'You do not have permission to perform this action.',
        required: permissions,
      });
    }
    return next();
  };
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Required role: ${roles.join(' or ')}.`,
      });
    }
    return next();
  };
}
