import AuditLog from '../models/AuditLog.js';

export async function logAudit({
  req,
  actor,
  action,
  entityType,
  entityId,
  entityName,
  summary,
  changes,
  locationId,
}) {
  try {
    const user = actor || req?.user;
    await AuditLog.create({
      actorId: user?._id || null,
      actorName: user?.fullName || user?.name || 'System',
      actorEmail: user?.email || 'system@esds.local',
      actorRole: user?.role || 'system',
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      entityName: entityName || '',
      summary: summary || `${action} ${entityType}`,
      changes: changes || null,
      locationId: locationId || user?.locationId?._id || user?.locationId || null,
      ipAddress: req?.ip || req?.socket?.remoteAddress || '',
    });
  } catch (err) {
    console.warn('[AUDIT] Failed to record audit log:', err.message);
  }
}

export function diffFields(beforeObj, afterObj, fields) {
  const diff = {};
  for (const field of fields) {
    const prev = beforeObj?.[field];
    const next = afterObj?.[field];
    const prevStr = prev instanceof Date ? prev.toISOString() : JSON.stringify(prev ?? null);
    const nextStr = next instanceof Date ? next.toISOString() : JSON.stringify(next ?? null);
    if (prevStr !== nextStr) {
      diff[field] = { from: prev ?? null, to: next ?? null };
    }
  }
  return Object.keys(diff).length > 0 ? diff : null;
}
