import express from 'express';
import mongoose from 'mongoose';
import Chemical from '../models/Chemical.js';
import SdsDocument from '../models/SdsDocument.js';
import RiskAssessment from '../models/RiskAssessment.js';
import HygieneReading from '../models/HygieneReading.js';
import ExposureReport from '../models/ExposureReport.js';
import PpeItem from '../models/PpeItem.js';
import Location from '../models/Location.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

router.get(
  '/',
  authenticate,
  requirePermission('dashboard:read'),
  asyncHandler(async (req, res) => {
    const { locationId } = req.query;
    const filterByLocation = locationId && locationId !== 'all' && mongoose.Types.ObjectId.isValid(locationId);
    const locObjId = filterByLocation ? new mongoose.Types.ObjectId(locationId) : null;

    const chemFilter = locObjId ? { locationId: locObjId } : {};
    const sdsFilter = locObjId ? { locationIds: locObjId } : {};
    const riskFilter = locObjId ? { locationId: locObjId, status: { $ne: 'Archived' } } : { status: { $ne: 'Archived' } };
    const hygieneFilter = locObjId ? { locationId: locObjId } : {};
    const exposureFilter = locObjId ? { locationId: locObjId } : {};
    const ppeFilter = locObjId ? { locationId: locObjId } : {};

    const [
      locations,
      totalChemicals,
      availableChemicals,
      lowStockChemicals,
      outOfStockChemicals,
      highRiskChemicals,
      riskBreakdownAgg,
      sdsTotal,
      sdsNeedsReview,
      sdsExpired,
      sdsApproved,
      sdsDraft,
      chemByLocationAgg,
      hygieneReadings,
      openExposures,
      ppeItems,
      recentAudits,
      reviewQueue,
      highRiskList,
      activeRiskAssessments,
    ] = await Promise.all([
      Location.find({ isActive: true }).populate('organizationId', 'name code').sort({ name: 1 }),
      Chemical.countDocuments(chemFilter),
      Chemical.countDocuments({ ...chemFilter, isAvailable: true }),
      Chemical.countDocuments({ ...chemFilter, availabilityStatus: 'Low Stock' }),
      Chemical.countDocuments({ ...chemFilter, availabilityStatus: 'Out of Stock' }),
      Chemical.countDocuments({ ...chemFilter, riskLevel: { $in: ['High', 'Critical'] } }),
      Chemical.aggregate([
        { $match: chemFilter },
        { $group: { _id: '$riskLevel', count: { $sum: 1 } } },
      ]),
      SdsDocument.countDocuments(sdsFilter),
      SdsDocument.countDocuments({ ...sdsFilter, reviewStatus: 'Needs Review' }),
      SdsDocument.countDocuments({ ...sdsFilter, reviewStatus: 'Expired' }),
      SdsDocument.countDocuments({ ...sdsFilter, reviewStatus: 'Approved' }),
      SdsDocument.countDocuments({ ...sdsFilter, reviewStatus: 'Draft' }),
      Chemical.aggregate([
        { $group: { _id: '$locationId', total: { $sum: 1 }, highRisk: { $sum: { $cond: [{ $in: ['$riskLevel', ['High', 'Critical']] }, 1, 0] } } } },
      ]),
      HygieneReading.find(hygieneFilter).sort({ recordedAt: -1 }).limit(30),
      ExposureReport.countDocuments({ ...exposureFilter, status: { $in: ['Open', 'Under Investigation'] } }),
      PpeItem.find(ppeFilter),
      AuditLog.find(locObjId ? { $or: [{ locationId: locObjId }, { locationId: null }] } : {})
        .sort({ createdAt: -1 })
        .limit(8),
      SdsDocument.find({ ...sdsFilter, reviewStatus: { $in: ['Needs Review', 'Expired'] } })
        .sort({ nextReviewDate: 1 })
        .limit(6)
        .select('title documentNumber chemicalName casNumber reviewStatus nextReviewDate version'),
      Chemical.find({ ...chemFilter, riskLevel: { $in: ['High', 'Critical'] } })
        .populate('locationId', 'name code')
        .sort({ riskLevel: -1, name: 1 })
        .limit(6)
        .select('name casNumber riskLevel availabilityStatus quantity unit locationId ghsPictograms'),
      RiskAssessment.countDocuments(riskFilter),
    ]);

    const riskOrder = ['Low', 'Medium', 'High', 'Critical'];
    const riskDistribution = riskOrder.map((level) => {
      const found = riskBreakdownAgg.find((item) => item._id === level);
      return { level, count: found ? found.count : 0 };
    });

    const locationMap = new Map(locations.map((l) => [l._id.toString(), l]));
    const inventoryByLocation = chemByLocationAgg
      .map((entry) => {
        const loc = locationMap.get(String(entry._id));
        if (!loc) return null;
        return {
          locationId: loc._id,
          name: loc.code,
          fullName: loc.name,
          total: entry.total,
          highRisk: entry.highRisk,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.total - a.total);

    const exceedances = hygieneReadings.filter((r) => r.status === 'Exceedance').length;
    const warnings = hygieneReadings.filter((r) => r.status === 'Warning').length;
    const normalReadings = hygieneReadings.filter((r) => r.status === 'Normal').length;

    const ppeLowStock = ppeItems.filter((p) => p.stockStatus !== 'In Stock').length;
    const ppeActionRequired = ppeItems.filter((p) => p.evaluationStatus === 'Action Required').length;

    res.json({
      selectedLocationId: filterByLocation ? locationId : 'all',
      locations,
      kpis: {
        chemicalInventory: {
          total: totalChemicals,
          available: availableChemicals,
          lowStock: lowStockChemicals,
          outOfStock: outOfStockChemicals,
        },
        sdsLibrary: {
          total: sdsTotal,
          approved: sdsApproved,
          draft: sdsDraft,
        },
        sdsReview: {
          pending: sdsNeedsReview + sdsExpired,
          needsReview: sdsNeedsReview,
          expired: sdsExpired,
        },
        highRiskChemicals: {
          total: highRiskChemicals,
          activeAssessments: activeRiskAssessments,
        },
      },
      secondaryStats: {
        hygieneExceedances: exceedances,
        hygieneWarnings: warnings,
        hygieneNormal: normalReadings,
        openExposures,
        ppeTotal: ppeItems.length,
        ppeLowStock,
        ppeActionRequired,
      },
      charts: {
        riskDistribution,
        sdsStatus: [
          { name: 'Approved', value: sdsApproved },
          { name: 'Needs Review', value: sdsNeedsReview },
          { name: 'Expired', value: sdsExpired },
          { name: 'Draft', value: sdsDraft },
        ],
        inventoryByLocation,
        hygieneSummary: [
          { name: 'Normal', value: normalReadings },
          { name: 'Warning', value: warnings },
          { name: 'Exceedance', value: exceedances },
        ],
      },
      reviewQueue,
      highRiskList,
      recentAudits,
    });
  })
);

export default router;
