import express from 'express';
import mongoose from 'mongoose';
import Chemical from '../models/Chemical.js';
import SdsDocument from '../models/SdsDocument.js';
import RiskAssessment from '../models/RiskAssessment.js';
import HygieneReading from '../models/HygieneReading.js';
import ExposureReport from '../models/ExposureReport.js';
import PpeItem from '../models/PpeItem.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, hasPermission, requirePermission } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { logAudit } from '../utils/audit.js';
import { toCsv } from '../utils/csv.js';

const router = express.Router();

const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export const REPORT_CATALOG = [
  { id: 'chemical-inventory', title: 'Chemical Inventory Report', category: 'Inventory', description: 'Complete register of stored chemicals, CAS numbers, quantities, thresholds, and locations.' },
  { id: 'sds-revision', title: 'SDS Revision & Review Report', category: 'Compliance', description: 'All safety datasheets with current version, revision date, next review date, and approval status.' },
  { id: 'high-hazard', title: 'High Hazard Chemical Report', category: 'Safety', description: 'Filtered list of High and Critical risk chemicals with GHS pictograms, signal words, and controls.' },
  { id: 'industrial-hygiene', title: 'Industrial Hygiene Monitoring Report', category: 'Hygiene', description: 'Air quality readings across building sensors, personal air sampling, PID, and laboratory tests.' },
  { id: 'chemical-ppe', title: 'Chemical PPE Register', category: 'PPE', description: 'PPE stock, reorder thresholds, chemical assignments, condition, and latest evaluation status.' },
  { id: 'risk-assessment', title: 'Chemical Risk Assessment Report', category: 'Safety', description: 'Inherent and residual likelihood/severity scores, risk ratings, and control measures.' },
  { id: 'exposure-summary', title: 'Exposure Incident Summary', category: 'Hygiene', description: 'Reported workplace exposure events, severity, follow-up requirements, and investigation status.' },
  { id: 'audit-trail', title: 'System Audit Trail Report', category: 'Governance', description: 'Chronological record of user logins, CRUD operations, SDS reviews, evaluations, and exports.' },
];

router.get(
  '/catalog',
  authenticate,
  requirePermission('report:read'),
  (_req, res) => {
    res.json({ reports: REPORT_CATALOG });
  }
);

router.get(
  '/:type',
  authenticate,
  requirePermission('report:read'),
  asyncHandler(async (req, res) => {
    const { type } = req.params;
    const { locationId = 'all', format = 'json' } = req.query;
    const filterLoc = locationId && locationId !== 'all' && mongoose.Types.ObjectId.isValid(locationId);
    const locObjId = filterLoc ? new mongoose.Types.ObjectId(locationId) : null;

    if (format === 'csv' && !hasPermission(req.user, 'report:export')) {
      return res.status(403).json({ message: 'You do not have permission to export CSV reports.' });
    }

    let columns = [];
    let rows = [];
    let title = '';

    switch (type) {
      case 'chemical-inventory': {
        title = 'Chemical Inventory Report';
        const data = await Chemical.find(locObjId ? { locationId: locObjId } : {})
          .populate('locationId', 'name code')
          .populate('sdsId', 'documentNumber version reviewStatus')
          .sort({ name: 1 });
        columns = [
          { key: 'internalCode', label: 'Code' },
          { key: 'name', label: 'Chemical Name' },
          { key: 'casNumber', label: 'CAS Number' },
          { key: 'location', label: 'Location' },
          { key: 'storageArea', label: 'Storage Area' },
          { key: 'quantity', label: 'Quantity' },
          { key: 'availabilityStatus', label: 'Availability' },
          { key: 'riskLevel', label: 'Risk Level' },
          { key: 'sdsRef', label: 'Linked SDS' },
        ];
        rows = data.map((c) => ({
          internalCode: c.internalCode || '-',
          name: c.name,
          casNumber: c.casNumber,
          location: c.locationId ? `${c.locationId.code} — ${c.locationId.name}` : '-',
          storageArea: c.storageArea || '-',
          quantity: `${c.quantity} ${c.unit}`,
          availabilityStatus: c.availabilityStatus,
          riskLevel: c.riskLevel,
          sdsRef: c.sdsId ? `${c.sdsId.documentNumber} (v${c.sdsId.version})` : 'Missing',
        }));
        break;
      }
      case 'sds-revision': {
        title = 'SDS Revision & Review Report';
        const data = await SdsDocument.find(locObjId ? { locationIds: locObjId } : {})
          .populate('reviewedBy', 'fullName')
          .sort({ nextReviewDate: 1 });
        columns = [
          { key: 'documentNumber', label: 'SDS No.' },
          { key: 'title', label: 'Title' },
          { key: 'chemicalName', label: 'Chemical' },
          { key: 'casNumber', label: 'CAS Number' },
          { key: 'version', label: 'Version' },
          { key: 'revisionDate', label: 'Revision Date' },
          { key: 'nextReviewDate', label: 'Next Review' },
          { key: 'reviewStatus', label: 'Status' },
          { key: 'reviewedBy', label: 'Reviewed By' },
        ];
        rows = data.map((d) => ({
          documentNumber: d.documentNumber,
          title: d.title,
          chemicalName: d.chemicalName,
          casNumber: d.casNumber,
          version: d.version,
          revisionDate: fmtDate(d.revisionDate),
          nextReviewDate: fmtDate(d.nextReviewDate),
          reviewStatus: d.reviewStatus,
          reviewedBy: d.reviewedBy?.fullName || 'Pending',
        }));
        break;
      }
      case 'high-hazard': {
        title = 'High Hazard Chemical Report';
        const query = { riskLevel: { $in: ['High', 'Critical'] } };
        if (locObjId) query.locationId = locObjId;
        const data = await Chemical.find(query)
          .populate('locationId', 'name code')
          .sort({ riskLevel: -1, name: 1 });
        columns = [
          { key: 'name', label: 'Chemical Name' },
          { key: 'casNumber', label: 'CAS Number' },
          { key: 'riskLevel', label: 'Risk Level' },
          { key: 'signalWord', label: 'Signal Word' },
          { key: 'hazardClass', label: 'Hazard Class' },
          { key: 'ghs', label: 'GHS Codes' },
          { key: 'location', label: 'Location' },
          { key: 'quantity', label: 'Qty Stored' },
          { key: 'requiredPpe', label: 'Required PPE' },
        ];
        rows = data.map((c) => ({
          name: c.name,
          casNumber: c.casNumber,
          riskLevel: c.riskLevel,
          signalWord: c.signalWord,
          hazardClass: c.hazardClass,
          ghs: (c.ghsPictograms || []).join(', ') || '-',
          location: c.locationId ? `${c.locationId.code} — ${c.locationId.name}` : '-',
          quantity: `${c.quantity} ${c.unit}`,
          requiredPpe: (c.requiredPpe || []).join(', ') || '-',
        }));
        break;
      }
      case 'industrial-hygiene': {
        title = 'Industrial Hygiene Monitoring Report';
        const data = await HygieneReading.find(locObjId ? { locationId: locObjId } : {})
          .populate('locationId', 'name code')
          .sort({ recordedAt: -1 });
        columns = [
          { key: 'recordedAt', label: 'Date' },
          { key: 'location', label: 'Location' },
          { key: 'sourceType', label: 'Source Type' },
          { key: 'parameter', label: 'Parameter' },
          { key: 'sensorId', label: 'Sensor / Sample ID' },
          { key: 'value', label: 'Measured' },
          { key: 'oelLimit', label: 'OEL Limit' },
          { key: 'status', label: 'Status' },
          { key: 'sampledBy', label: 'Sampled By' },
        ];
        rows = data.map((r) => ({
          recordedAt: fmtDate(r.recordedAt),
          location: r.locationId ? r.locationId.code : '-',
          sourceType: r.sourceType,
          parameter: r.parameter,
          sensorId: r.sensorId || '-',
          value: `${r.value} ${r.unit}`,
          oelLimit: `${r.oelLimit} ${r.unit}`,
          status: r.status,
          sampledBy: r.sampledBy || '-',
        }));
        break;
      }
      case 'chemical-ppe': {
        title = 'Chemical PPE Register';
        const data = await PpeItem.find(locObjId ? { locationId: locObjId } : {})
          .populate('locationId', 'name code')
          .populate('assignedChemicals', 'name')
          .sort({ category: 1, name: 1 });
        columns = [
          { key: 'sku', label: 'SKU' },
          { key: 'name', label: 'PPE Item' },
          { key: 'category', label: 'Category' },
          { key: 'standard', label: 'Standard' },
          { key: 'location', label: 'Location' },
          { key: 'stock', label: 'Stock / Reorder' },
          { key: 'stockStatus', label: 'Stock Status' },
          { key: 'condition', label: 'Condition' },
          { key: 'evaluationStatus', label: 'Evaluation' },
          { key: 'assignedChemicals', label: 'Assigned Chemicals' },
        ];
        rows = data.map((p) => ({
          sku: p.sku,
          name: p.name,
          category: p.category,
          standard: p.standard || '-',
          location: p.locationId ? p.locationId.code : '-',
          stock: `${p.stockQty} / ${p.reorderLevel} ${p.unit}`,
          stockStatus: p.stockStatus,
          condition: p.condition,
          evaluationStatus: p.evaluationStatus,
          assignedChemicals: (p.assignedChemicals || []).map((c) => c.name).join(', ') || '-',
        }));
        break;
      }
      case 'risk-assessment': {
        title = 'Chemical Risk Assessment Report';
        const data = await RiskAssessment.find(locObjId ? { locationId: locObjId } : {})
          .populate('chemicalId', 'name casNumber')
          .populate('locationId', 'name code')
          .sort({ riskScore: -1 });
        columns = [
          { key: 'assessmentCode', label: 'Code' },
          { key: 'chemical', label: 'Chemical' },
          { key: 'casNumber', label: 'CAS' },
          { key: 'location', label: 'Location' },
          { key: 'activity', label: 'Activity' },
          { key: 'inherent', label: 'Inherent (L×S)' },
          { key: 'riskLevel', label: 'Risk Level' },
          { key: 'residual', label: 'Residual' },
          { key: 'nextReviewDate', label: 'Next Review' },
          { key: 'status', label: 'Status' },
        ];
        rows = data.map((a) => ({
          assessmentCode: a.assessmentCode,
          chemical: a.chemicalId?.name || '-',
          casNumber: a.chemicalId?.casNumber || '-',
          location: a.locationId?.code || '-',
          activity: a.activity,
          inherent: `${a.likelihood}×${a.severity} = ${a.riskScore}`,
          riskLevel: a.riskLevel,
          residual: `${a.residualScore} (${a.residualLevel})`,
          nextReviewDate: fmtDate(a.nextReviewDate),
          status: a.status,
        }));
        break;
      }
      case 'exposure-summary': {
        title = 'Exposure Incident Summary';
        const data = await ExposureReport.find(locObjId ? { locationId: locObjId } : {})
          .populate('locationId', 'name code')
          .populate('chemicalId', 'name')
          .sort({ dateOccurred: -1 });
        columns = [
          { key: 'reportCode', label: 'Report Code' },
          { key: 'dateOccurred', label: 'Date' },
          { key: 'location', label: 'Location' },
          { key: 'chemical', label: 'Chemical' },
          { key: 'affectedPerson', label: 'Affected Person' },
          { key: 'exposureType', label: 'Exposure Type' },
          { key: 'severity', label: 'Severity' },
          { key: 'medicalFollowUp', label: 'Medical Follow-up' },
          { key: 'status', label: 'Status' },
        ];
        rows = data.map((e) => ({
          reportCode: e.reportCode,
          dateOccurred: fmtDate(e.dateOccurred),
          location: e.locationId?.code || '-',
          chemical: e.chemicalId?.name || e.chemicalName || '-',
          affectedPerson: e.affectedPerson,
          exposureType: e.exposureType,
          severity: e.severity,
          medicalFollowUp: e.medicalFollowUp ? 'Yes' : 'No',
          status: e.status,
        }));
        break;
      }
      case 'audit-trail': {
        title = 'System Audit Trail Report';
        const data = await AuditLog.find(locObjId ? { locationId: locObjId } : {})
          .sort({ createdAt: -1 })
          .limit(300);
        columns = [
          { key: 'timestamp', label: 'Timestamp' },
          { key: 'actorName', label: 'User' },
          { key: 'actorRole', label: 'Role' },
          { key: 'action', label: 'Action' },
          { key: 'entityType', label: 'Entity' },
          { key: 'entityName', label: 'Record' },
          { key: 'summary', label: 'Summary' },
        ];
        rows = data.map((l) => ({
          timestamp: new Date(l.createdAt).toISOString().replace('T', ' ').slice(0, 19),
          actorName: l.actorName,
          actorRole: l.actorRole,
          action: l.action,
          entityType: l.entityType,
          entityName: l.entityName || '-',
          summary: l.summary,
        }));
        break;
      }
      default:
        return res.status(404).json({ message: `Unknown report type: ${type}` });
    }

    if (format === 'csv') {
      await logAudit({
        req,
        action: 'EXPORT',
        entityType: 'Report',
        entityName: title,
        summary: `Exported ${title} (${rows.length} rows) as CSV`,
        locationId: locObjId,
      });

      const csv = toCsv(columns, rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="esds-${type}-${fmtDate(new Date())}.csv"`);
      return res.send(csv);
    }

    res.json({
      type,
      title,
      generatedAt: new Date().toISOString(),
      locationId: locObjId ? locationId : 'all',
      columns,
      rows,
      total: rows.length,
    });
  })
);

export default router;
