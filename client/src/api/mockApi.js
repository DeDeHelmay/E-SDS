import { createInitialMockDb, ROLE_PERMISSIONS } from './mockSeed.js';

const STORAGE_KEY = 'esds_mock_db_v1';

const REPORT_CATALOG = [
  { id: 'chemical-inventory', title: 'Chemical Inventory Report', category: 'Inventory', description: 'Complete register of stored chemicals, CAS numbers, quantities, thresholds, and locations.' },
  { id: 'sds-revision', title: 'SDS Revision & Review Report', category: 'Compliance', description: 'All safety datasheets with current version, revision date, next review date, and approval status.' },
  { id: 'high-hazard', title: 'High Hazard Chemical Report', category: 'Safety', description: 'Filtered list of High and Critical risk chemicals with GHS pictograms, signal words, and controls.' },
  { id: 'industrial-hygiene', title: 'Industrial Hygiene Monitoring Report', category: 'Hygiene', description: 'Air quality readings across building sensors, personal air sampling, PID, and laboratory tests.' },
  { id: 'chemical-ppe', title: 'Chemical PPE Register', category: 'PPE', description: 'PPE stock, reorder thresholds, chemical assignments, condition, and latest evaluation status.' },
  { id: 'risk-assessment', title: 'Chemical Risk Assessment Report', category: 'Safety', description: 'Inherent and residual likelihood/severity scores, risk ratings, and control measures.' },
  { id: 'exposure-summary', title: 'Exposure Incident Summary', category: 'Hygiene', description: 'Reported workplace exposure events, severity, follow-up requirements, and investigation status.' },
  { id: 'audit-trail', title: 'System Audit Trail Report', category: 'Governance', description: 'Chronological record of user logins, CRUD operations, SDS reviews, evaluations, and exports.' },
];

const uid = (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const calcRiskLevel = (s) => (s >= 16 ? 'Critical' : s >= 10 ? 'High' : s >= 5 ? 'Medium' : 'Low');
const calcChemStatus = (qty, min, current) => {
  if (current === 'Quarantined') return { availabilityStatus: 'Quarantined', isAvailable: false };
  if (qty <= 0) return { availabilityStatus: 'Out of Stock', isAvailable: false };
  if (qty <= min) return { availabilityStatus: 'Low Stock', isAvailable: true };
  return { availabilityStatus: 'Available', isAvailable: true };
};
const calcPpeStatus = (qty, reorder) => (qty <= 0 ? 'Out of Stock' : qty <= reorder ? 'Low Stock' : 'In Stock');
const calcHygieneStatus = (val, oel) => (val >= oel ? 'Exceedance' : val >= oel * 0.5 ? 'Warning' : 'Normal');

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore corrupted storage
  }
  const fresh = createInitialMockDb();
  saveDb(fresh);
  return fresh;
}

function saveDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore quota issues
  }
}

function parseBody(data) {
  if (!data) return {};
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    const out = {};
    for (const [k, v] of data.entries()) {
      if (v instanceof File) continue;
      if (k === 'ghsPictograms' || k === 'locationIds' || k === 'sections') {
        try { out[k] = JSON.parse(v); } catch { out[k] = []; }
      } else {
        out[k] = v;
      }
    }
    return out;
  }
  if (typeof data === 'string') {
    try { return JSON.parse(data); } catch { return {}; }
  }
  return data;
}

function getSafeUser(db, user) {
  if (!user) return null;
  const { demoPass: _ignored, ...rest } = user;
  const org = db.organizations.find((o) => o._id === user.organizationId) || null;
  const loc = db.locations.find((l) => l._id === user.locationId) || null;
  return {
    ...rest,
    organizationId: org ? { _id: org._id, name: org.name, code: org.code } : null,
    locationId: loc ? { _id: loc._id, name: loc.name, code: loc.code, building: loc.building } : null,
    permissions: ROLE_PERMISSIONS[user.role] || [],
  };
}

function getCurrentUser(db) {
  try {
    const cached = JSON.parse(localStorage.getItem('esds_user') || 'null');
    if (cached?._id) {
      return db.users.find((u) => u._id === cached._id) || db.users[0];
    }
  } catch {
    // ignore
  }
  return db.users[0];
}

function addAudit(db, actor, { action, entityType, entityName, summary, locationId = null, changes = null }) {
  db.auditLogs.unshift({
    _id: uid('aud'),
    actorName: actor?.fullName || 'Demo User',
    actorEmail: actor?.email || 'demo@esds.local',
    actorRole: actor?.role || 'viewer',
    action,
    entityType,
    entityName: entityName || '',
    summary,
    changes,
    locationId,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 250) db.auditLogs = db.auditLogs.slice(0, 250);
}

const byId = (arr, id) => arr.find((item) => item._id === id) || null;

function populateChem(db, c) {
  return {
    ...c,
    locationId: byId(db.locations, c.locationId),
    sdsId: byId(db.sdsDocuments, c.sdsId),
  };
}

function populateSds(db, d) {
  return {
    ...d,
    chemicalId: byId(db.chemicals, d.chemicalId),
    locationIds: (d.locationIds || []).map((id) => byId(db.locations, id)).filter(Boolean),
    uploadedBy: byId(db.users, d.uploadedBy),
    reviewedBy: byId(db.users, d.reviewedBy),
  };
}

function populateRisk(db, r) {
  return {
    ...r,
    chemicalId: byId(db.chemicals, r.chemicalId),
    locationId: byId(db.locations, r.locationId),
    assessedBy: byId(db.users, r.assessedBy),
  };
}

function toCsv(columns, rows) {
  const esc = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  return [
    columns.map((c) => esc(c.label)).join(','),
    ...rows.map((r) => columns.map((c) => esc(r[c.key])).join(',')),
  ].join('\r\n');
}

function buildReport(db, type, locationId) {
  const locMatch = (id) => !locationId || locationId === 'all' || id === locationId;
  switch (type) {
    case 'chemical-inventory':
      return {
        title: 'Chemical Inventory Report',
        columns: [
          { key: 'internalCode', label: 'Code' }, { key: 'name', label: 'Chemical Name' },
          { key: 'casNumber', label: 'CAS Number' }, { key: 'location', label: 'Location' },
          { key: 'quantity', label: 'Quantity' }, { key: 'availabilityStatus', label: 'Availability' },
          { key: 'riskLevel', label: 'Risk Level' }, { key: 'sdsRef', label: 'Linked SDS' },
        ],
        rows: db.chemicals.filter((c) => locMatch(c.locationId)).map((c) => {
          const loc = byId(db.locations, c.locationId);
          const sds = byId(db.sdsDocuments, c.sdsId);
          return {
            internalCode: c.internalCode || '-', name: c.name, casNumber: c.casNumber,
            location: loc ? `${loc.code} — ${loc.name}` : '-', quantity: `${c.quantity} ${c.unit}`,
            availabilityStatus: c.availabilityStatus, riskLevel: c.riskLevel,
            sdsRef: sds ? `${sds.documentNumber} (v${sds.version})` : 'Missing',
          };
        }),
      };
    case 'sds-revision':
      return {
        title: 'SDS Revision & Review Report',
        columns: [
          { key: 'documentNumber', label: 'SDS No.' }, { key: 'title', label: 'Title' },
          { key: 'chemicalName', label: 'Chemical' }, { key: 'casNumber', label: 'CAS' },
          { key: 'version', label: 'Version' }, { key: 'revisionDate', label: 'Revision Date' },
          { key: 'nextReviewDate', label: 'Next Review' }, { key: 'reviewStatus', label: 'Status' },
        ],
        rows: db.sdsDocuments.filter((d) => !locationId || locationId === 'all' || (d.locationIds || []).includes(locationId)).map((d) => ({
          documentNumber: d.documentNumber, title: d.title, chemicalName: d.chemicalName,
          casNumber: d.casNumber, version: d.version, revisionDate: fmtDate(d.revisionDate),
          nextReviewDate: fmtDate(d.nextReviewDate), reviewStatus: d.reviewStatus,
        })),
      };
    case 'high-hazard':
      return {
        title: 'High Hazard Chemical Report',
        columns: [
          { key: 'name', label: 'Chemical Name' }, { key: 'casNumber', label: 'CAS' },
          { key: 'riskLevel', label: 'Risk Level' }, { key: 'signalWord', label: 'Signal Word' },
          { key: 'ghs', label: 'GHS Codes' }, { key: 'location', label: 'Location' },
          { key: 'requiredPpe', label: 'Required PPE' },
        ],
        rows: db.chemicals.filter((c) => locMatch(c.locationId) && ['High', 'Critical'].includes(c.riskLevel)).map((c) => ({
          name: c.name, casNumber: c.casNumber, riskLevel: c.riskLevel, signalWord: c.signalWord,
          ghs: (c.ghsPictograms || []).join(', '), location: byId(db.locations, c.locationId)?.code || '-',
          requiredPpe: (c.requiredPpe || []).join(', '),
        })),
      };
    case 'industrial-hygiene':
      return {
        title: 'Industrial Hygiene Monitoring Report',
        columns: [
          { key: 'recordedAt', label: 'Date' }, { key: 'location', label: 'Location' },
          { key: 'sourceType', label: 'Source' }, { key: 'parameter', label: 'Parameter' },
          { key: 'value', label: 'Measured' }, { key: 'oelLimit', label: 'OEL' }, { key: 'status', label: 'Status' },
        ],
        rows: db.hygieneReadings.filter((r) => locMatch(r.locationId)).map((r) => ({
          recordedAt: fmtDate(r.recordedAt), location: byId(db.locations, r.locationId)?.code || '-',
          sourceType: r.sourceType, parameter: r.parameter, value: `${r.value} ${r.unit}`,
          oelLimit: `${r.oelLimit} ${r.unit}`, status: r.status,
        })),
      };
    case 'chemical-ppe':
      return {
        title: 'Chemical PPE Register',
        columns: [
          { key: 'sku', label: 'SKU' }, { key: 'name', label: 'PPE Item' }, { key: 'category', label: 'Category' },
          { key: 'location', label: 'Location' }, { key: 'stock', label: 'Stock / Reorder' },
          { key: 'condition', label: 'Condition' }, { key: 'evaluationStatus', label: 'Evaluation' },
        ],
        rows: db.ppeItems.filter((p) => locMatch(p.locationId)).map((p) => ({
          sku: p.sku, name: p.name, category: p.category, location: byId(db.locations, p.locationId)?.code || '-',
          stock: `${p.stockQty} / ${p.reorderLevel} ${p.unit}`, condition: p.condition, evaluationStatus: p.evaluationStatus,
        })),
      };
    case 'risk-assessment':
      return {
        title: 'Chemical Risk Assessment Report',
        columns: [
          { key: 'assessmentCode', label: 'Code' }, { key: 'chemical', label: 'Chemical' },
          { key: 'location', label: 'Location' }, { key: 'inherent', label: 'Inherent' },
          { key: 'riskLevel', label: 'Risk Level' }, { key: 'residual', label: 'Residual' }, { key: 'status', label: 'Status' },
        ],
        rows: db.riskAssessments.filter((a) => locMatch(a.locationId)).map((a) => ({
          assessmentCode: a.assessmentCode, chemical: byId(db.chemicals, a.chemicalId)?.name || '-',
          location: byId(db.locations, a.locationId)?.code || '-', inherent: `${a.likelihood}×${a.severity}=${a.riskScore}`,
          riskLevel: a.riskLevel, residual: `${a.residualScore} (${a.residualLevel})`, status: a.status,
        })),
      };
    case 'exposure-summary':
      return {
        title: 'Exposure Incident Summary',
        columns: [
          { key: 'reportCode', label: 'Code' }, { key: 'dateOccurred', label: 'Date' },
          { key: 'location', label: 'Location' }, { key: 'chemical', label: 'Chemical' },
          { key: 'affectedPerson', label: 'Affected Person' }, { key: 'exposureType', label: 'Type' },
          { key: 'severity', label: 'Severity' }, { key: 'status', label: 'Status' },
        ],
        rows: db.exposureReports.filter((e) => locMatch(e.locationId)).map((e) => ({
          reportCode: e.reportCode, dateOccurred: fmtDate(e.dateOccurred), location: byId(db.locations, e.locationId)?.code || '-',
          chemical: byId(db.chemicals, e.chemicalId)?.name || e.chemicalName || '-', affectedPerson: e.affectedPerson,
          exposureType: e.exposureType, severity: e.severity, status: e.status,
        })),
      };
    case 'audit-trail':
    default:
      return {
        title: 'System Audit Trail Report',
        columns: [
          { key: 'timestamp', label: 'Timestamp' }, { key: 'actorName', label: 'User' },
          { key: 'actorRole', label: 'Role' }, { key: 'action', label: 'Action' },
          { key: 'entityType', label: 'Entity' }, { key: 'summary', label: 'Summary' },
        ],
        rows: db.auditLogs.map((l) => ({
          timestamp: new Date(l.createdAt).toISOString().replace('T', ' ').slice(0, 19),
          actorName: l.actorName, actorRole: l.actorRole, action: l.action,
          entityType: l.entityType, summary: l.summary,
        })),
      };
  }
}

function respond(config, data, status = 200) {
  return Promise.resolve({ data, status, statusText: 'OK', headers: {}, config });
}

function fail(config, message, status = 400) {
  const err = new Error(message);
  err.response = { data: { message }, status, statusText: 'Error', headers: {}, config };
  return Promise.reject(err);
}

export async function mockAdapter(config) {
  const db = loadDb();
  const method = (config.method || 'get').toLowerCase();
  const rawUrl = (config.url || '').replace(/^\/api/, '').split('?')[0];
  const path = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  const params = config.params || {};
  const body = parseBody(config.data);
  const actor = getCurrentUser(db);

  // Small realistic delay for smooth UI loaders
  await new Promise((r) => setTimeout(r, 40));

  // --- AUTH ---
  if (method === 'post' && path === '/auth/login') {
    const email = String(body.email || '').toLowerCase().trim();
    const user = db.users.find((u) => u.email.toLowerCase() === email && u.isActive);
    if (!user || user.demoPass !== body.password) {
      return fail(config, 'Invalid credentials. Try one of the demo accounts below.', 401);
    }
    user.lastLoginAt = new Date().toISOString();
    addAudit(db, user, { action: 'LOGIN', entityType: 'User', entityName: user.fullName, summary: `${user.fullName} signed in (${user.role})` });
    saveDb(db);
    return respond(config, { token: `mock-token-${user._id}`, user: getSafeUser(db, user) });
  }
  if (method === 'get' && path === '/auth/me') {
    const token = localStorage.getItem('esds_token') || '';
    const userId = token.replace('mock-token-', '');
    const user = db.users.find((u) => u._id === userId);
    if (!user) return fail(config, 'Session expired.', 401);
    return respond(config, { user: getSafeUser(db, user) });
  }

  // --- DASHBOARD ---
  if (method === 'get' && path === '/dashboard') {
    const locId = params.locationId;
    const matchLoc = (id) => !locId || locId === 'all' || id === locId;
    const chems = db.chemicals.filter((c) => matchLoc(c.locationId));
    const sdsList = db.sdsDocuments.filter((d) => !locId || locId === 'all' || (d.locationIds || []).includes(locId));
    const risks = db.riskAssessments.filter((r) => matchLoc(r.locationId) && r.status !== 'Archived');
    const readings = db.hygieneReadings.filter((r) => matchLoc(r.locationId));
    const exposures = db.exposureReports.filter((e) => matchLoc(e.locationId));
    const ppes = db.ppeItems.filter((p) => matchLoc(p.locationId));

    const inventoryByLocation = db.locations.map((loc) => {
      const list = db.chemicals.filter((c) => c.locationId === loc._id);
      return {
        locationId: loc._id,
        name: loc.code,
        fullName: loc.name,
        total: list.length,
        highRisk: list.filter((c) => ['High', 'Critical'].includes(c.riskLevel)).length,
      };
    });

    return respond(config, {
      selectedLocationId: locId || 'all',
      locations: db.locations.map((l) => ({ ...l, organizationId: byId(db.organizations, l.organizationId) })),
      kpis: {
        chemicalInventory: {
          total: chems.length,
          available: chems.filter((c) => c.isAvailable).length,
          lowStock: chems.filter((c) => c.availabilityStatus === 'Low Stock').length,
          outOfStock: chems.filter((c) => c.availabilityStatus === 'Out of Stock').length,
        },
        sdsLibrary: {
          total: sdsList.length,
          approved: sdsList.filter((d) => d.reviewStatus === 'Approved').length,
          draft: sdsList.filter((d) => d.reviewStatus === 'Draft').length,
        },
        sdsReview: {
          pending: sdsList.filter((d) => ['Needs Review', 'Expired'].includes(d.reviewStatus)).length,
          needsReview: sdsList.filter((d) => d.reviewStatus === 'Needs Review').length,
          expired: sdsList.filter((d) => d.reviewStatus === 'Expired').length,
        },
        highRiskChemicals: {
          total: chems.filter((c) => ['High', 'Critical'].includes(c.riskLevel)).length,
          activeAssessments: risks.length,
        },
      },
      secondaryStats: {
        hygieneExceedances: readings.filter((r) => r.status === 'Exceedance').length,
        hygieneWarnings: readings.filter((r) => r.status === 'Warning').length,
        hygieneNormal: readings.filter((r) => r.status === 'Normal').length,
        openExposures: exposures.filter((e) => ['Open', 'Under Investigation'].includes(e.status)).length,
        ppeTotal: ppes.length,
        ppeLowStock: ppes.filter((p) => p.stockStatus !== 'In Stock').length,
        ppeActionRequired: ppes.filter((p) => p.evaluationStatus === 'Action Required').length,
      },
      charts: {
        riskDistribution: ['Low', 'Medium', 'High', 'Critical'].map((level) => ({
          level,
          count: chems.filter((c) => c.riskLevel === level).length,
        })),
        sdsStatus: ['Approved', 'Needs Review', 'Expired', 'Draft'].map((name) => ({
          name,
          value: sdsList.filter((d) => d.reviewStatus === name).length,
        })),
        inventoryByLocation,
      },
      reviewQueue: sdsList.filter((d) => ['Needs Review', 'Expired'].includes(d.reviewStatus)).slice(0, 6),
      highRiskList: chems.filter((c) => ['High', 'Critical'].includes(c.riskLevel)).slice(0, 6).map((c) => populateChem(db, c)),
      recentAudits: db.auditLogs.slice(0, 8),
    });
  }

  // --- CHEMICALS ---
  if (method === 'get' && path.startsWith('/chemicals/by-qr/')) {
    const token = path.split('/').pop().toUpperCase();
    const chem = db.chemicals.find((c) => c.qrCodeToken === token);
    if (!chem) return fail(config, 'No chemical found for this QR code.', 404);
    const latestRisk = db.riskAssessments.find((r) => r.chemicalId === chem._id) || null;
    return respond(config, { chemical: populateChem(db, chem), latestRisk });
  }
  if (method === 'get' && path === '/chemicals') {
    let list = [...db.chemicals];
    const q = String(params.search || '').toLowerCase().trim();
    if (q) list = list.filter((c) => [c.name, c.casNumber, c.formula, c.internalCode, c.supplier].some((v) => String(v || '').toLowerCase().includes(q)));
    if (params.locationId && params.locationId !== 'all') list = list.filter((c) => c.locationId === params.locationId);
    if (params.availability === 'available') list = list.filter((c) => c.isAvailable);
    else if (params.availability === 'unavailable') list = list.filter((c) => !c.isAvailable);
    else if (params.availability && params.availability !== 'all') list = list.filter((c) => c.availabilityStatus === params.availability);
    if (params.riskLevel && params.riskLevel !== 'all') list = list.filter((c) => c.riskLevel === params.riskLevel);
    return respond(config, { chemicals: list.map((c) => populateChem(db, c)), total: list.length });
  }
  if (method === 'post' && path === '/chemicals') {
    const status = calcChemStatus(Number(body.quantity || 0), Number(body.minThreshold || 5), body.availabilityStatus);
    const chem = { ...body, _id: uid('chm'), quantity: Number(body.quantity || 0), minThreshold: Number(body.minThreshold || 5), ...status, qrCodeToken: `CHM-${Math.random().toString(36).slice(2, 10).toUpperCase()}` };
    db.chemicals.push(chem);
    addAudit(db, actor, { action: 'CREATE', entityType: 'Chemical', entityName: chem.name, summary: `Added chemical ${chem.name} (${chem.casNumber})`, locationId: chem.locationId });
    saveDb(db);
    return respond(config, { chemical: populateChem(db, chem) }, 201);
  }
  if (method === 'put' && path.startsWith('/chemicals/')) {
    const id = path.split('/').pop();
    const idx = db.chemicals.findIndex((c) => c._id === id);
    if (idx < 0) return fail(config, 'Chemical not found.', 404);
    const merged = { ...db.chemicals[idx], ...body, quantity: Number(body.quantity ?? db.chemicals[idx].quantity), minThreshold: Number(body.minThreshold ?? db.chemicals[idx].minThreshold) };
    Object.assign(merged, calcChemStatus(merged.quantity, merged.minThreshold, body.availabilityStatus));
    db.chemicals[idx] = merged;
    addAudit(db, actor, { action: 'UPDATE', entityType: 'Chemical', entityName: merged.name, summary: `Updated chemical ${merged.name}`, locationId: merged.locationId });
    saveDb(db);
    return respond(config, { chemical: populateChem(db, merged) });
  }
  if (method === 'delete' && path.startsWith('/chemicals/')) {
    const id = path.split('/').pop();
    const target = byId(db.chemicals, id);
    db.chemicals = db.chemicals.filter((c) => c._id !== id);
    addAudit(db, actor, { action: 'DELETE', entityType: 'Chemical', entityName: target?.name, summary: `Deleted chemical ${target?.name || id}`, locationId: target?.locationId });
    saveDb(db);
    return respond(config, { message: 'Deleted' });
  }

  // --- SDS ---
  if (method === 'get' && path === '/sds') {
    let list = [...db.sdsDocuments];
    const q = String(params.search || '').toLowerCase().trim();
    if (q) list = list.filter((d) => [d.title, d.documentNumber, d.chemicalName, d.casNumber, d.supplier].some((v) => String(v || '').toLowerCase().includes(q)));
    if (params.reviewStatus && params.reviewStatus !== 'all') list = list.filter((d) => d.reviewStatus === params.reviewStatus);
    if (params.locationId && params.locationId !== 'all') list = list.filter((d) => (d.locationIds || []).includes(params.locationId));
    return respond(config, { documents: list.map((d) => populateSds(db, d)), total: list.length });
  }
  if (method === 'post' && path === '/sds') {
    const doc = { ...body, _id: uid('sds'), uploadedBy: actor?._id, reviewedBy: body.reviewStatus === 'Approved' ? actor?._id : null, sections: [] };
    db.sdsDocuments.unshift(doc);
    addAudit(db, actor, { action: 'CREATE', entityType: 'SdsDocument', entityName: doc.documentNumber, summary: `Uploaded SDS ${doc.documentNumber} (${doc.chemicalName})` });
    saveDb(db);
    return respond(config, { document: populateSds(db, doc) }, 201);
  }
  if (method === 'put' && path.startsWith('/sds/')) {
    const id = path.split('/')[2];
    const idx = db.sdsDocuments.findIndex((d) => d._id === id);
    if (idx < 0) return fail(config, 'SDS not found.', 404);
    db.sdsDocuments[idx] = { ...db.sdsDocuments[idx], ...body };
    addAudit(db, actor, { action: 'UPDATE', entityType: 'SdsDocument', entityName: db.sdsDocuments[idx].documentNumber, summary: `Updated SDS ${db.sdsDocuments[idx].documentNumber}` });
    saveDb(db);
    return respond(config, { document: populateSds(db, db.sdsDocuments[idx]) });
  }
  if (method === 'patch' && /^\/sds\/[^/]+\/review$/.test(path)) {
    const id = path.split('/')[2];
    const doc = byId(db.sdsDocuments, id);
    if (!doc) return fail(config, 'SDS not found.', 404);
    const prev = doc.reviewStatus;
    Object.assign(doc, body, { reviewedBy: actor?._id, reviewedAt: new Date().toISOString() });
    addAudit(db, actor, { action: 'REVIEW', entityType: 'SdsDocument', entityName: doc.documentNumber, summary: `Reviewed SDS ${doc.documentNumber}: ${prev} -> ${doc.reviewStatus}` });
    saveDb(db);
    return respond(config, { document: populateSds(db, doc) });
  }
  if (method === 'delete' && path.startsWith('/sds/')) {
    const id = path.split('/').pop();
    const target = byId(db.sdsDocuments, id);
    db.sdsDocuments = db.sdsDocuments.filter((d) => d._id !== id);
    addAudit(db, actor, { action: 'DELETE', entityType: 'SdsDocument', entityName: target?.documentNumber, summary: `Deleted SDS ${target?.documentNumber || id}` });
    saveDb(db);
    return respond(config, { message: 'Deleted' });
  }

  // --- QR ---
  if (method === 'get' && path === '/qr/chemicals') {
    let list = [...db.chemicals];
    const q = String(params.search || '').toLowerCase().trim();
    if (q) list = list.filter((c) => [c.name, c.casNumber, c.qrCodeToken].some((v) => String(v || '').toLowerCase().includes(q)));
    if (params.locationId && params.locationId !== 'all') list = list.filter((c) => c.locationId === params.locationId);
    return respond(config, { chemicals: list.map((c) => populateChem(db, c)), total: list.length });
  }
  if (method === 'post' && path.startsWith('/qr/regenerate/')) {
    const id = path.split('/').pop();
    const chem = byId(db.chemicals, id);
    if (!chem) return fail(config, 'Chemical not found.', 404);
    chem.qrCodeToken = `CHM-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
    addAudit(db, actor, { action: 'REGENERATE', entityType: 'ChemicalQR', entityName: chem.name, summary: `Regenerated QR token for ${chem.name}` });
    saveDb(db);
    return respond(config, { chemical: populateChem(db, chem) });
  }

  // --- RISKS ---
  if (method === 'get' && path === '/risks') {
    let list = [...db.riskAssessments];
    if (params.locationId && params.locationId !== 'all') list = list.filter((r) => r.locationId === params.locationId);
    if (params.riskLevel && params.riskLevel !== 'all') list = list.filter((r) => r.riskLevel === params.riskLevel);
    const q = String(params.search || '').toLowerCase().trim();
    if (q) {
      list = list.filter((r) => {
        const ch = byId(db.chemicals, r.chemicalId);
        return [r.assessmentCode, r.activity, ch?.name, ch?.casNumber].some((v) => String(v || '').toLowerCase().includes(q));
      });
    }
    const matrix = Array.from({ length: 5 }, (_, sIdx) =>
      Array.from({ length: 5 }, (_, lIdx) => ({ likelihood: lIdx + 1, severity: 5 - sIdx, count: 0 }))
    );
    list.forEach((a) => {
      const r = 5 - Math.min(5, Math.max(1, a.severity));
      const c = Math.min(5, Math.max(1, a.likelihood)) - 1;
      if (matrix[r]?.[c]) matrix[r][c].count += 1;
    });
    return respond(config, { assessments: list.map((r) => populateRisk(db, r)), total: list.length, matrix });
  }
  if (method === 'post' && path === '/risks') {
    const score = Number(body.likelihood) * Number(body.severity);
    const resScore = Number(body.residualLikelihood) * Number(body.residualSeverity);
    const ra = { ...body, _id: uid('ra'), assessmentCode: `RA-${Date.now().toString().slice(-5)}`, riskScore: score, riskLevel: calcRiskLevel(score), residualScore: resScore, residualLevel: calcRiskLevel(resScore), assessedBy: actor?._id, assessmentDate: new Date().toISOString() };
    db.riskAssessments.unshift(ra);
    const chem = byId(db.chemicals, ra.chemicalId);
    if (chem) chem.riskLevel = ra.riskLevel;
    addAudit(db, actor, { action: 'CREATE', entityType: 'RiskAssessment', entityName: ra.assessmentCode, summary: `Created risk assessment ${ra.assessmentCode} (${ra.riskLevel})` });
    saveDb(db);
    return respond(config, { assessment: populateRisk(db, ra) }, 201);
  }
  if (method === 'put' && path.startsWith('/risks/')) {
    const id = path.split('/').pop();
    const idx = db.riskAssessments.findIndex((r) => r._id === id);
    if (idx < 0) return fail(config, 'Risk assessment not found.', 404);
    const merged = { ...db.riskAssessments[idx], ...body };
    merged.riskScore = Number(merged.likelihood) * Number(merged.severity);
    merged.riskLevel = calcRiskLevel(merged.riskScore);
    merged.residualScore = Number(merged.residualLikelihood) * Number(merged.residualSeverity);
    merged.residualLevel = calcRiskLevel(merged.residualScore);
    db.riskAssessments[idx] = merged;
    addAudit(db, actor, { action: 'UPDATE', entityType: 'RiskAssessment', entityName: merged.assessmentCode, summary: `Updated ${merged.assessmentCode}` });
    saveDb(db);
    return respond(config, { assessment: populateRisk(db, merged) });
  }
  if (method === 'delete' && path.startsWith('/risks/')) {
    const id = path.split('/').pop();
    db.riskAssessments = db.riskAssessments.filter((r) => r._id !== id);
    addAudit(db, actor, { action: 'DELETE', entityType: 'RiskAssessment', entityName: id, summary: 'Deleted risk assessment' });
    saveDb(db);
    return respond(config, { message: 'Deleted' });
  }

  // --- HYGIENE ---
  if (method === 'get' && path === '/hygiene/readings') {
    let list = [...db.hygieneReadings];
    if (params.locationId && params.locationId !== 'all') list = list.filter((r) => r.locationId === params.locationId);
    if (params.sourceType && params.sourceType !== 'all') list = list.filter((r) => r.sourceType === params.sourceType);
    const summary = {
      total: list.length,
      normal: list.filter((r) => r.status === 'Normal').length,
      warning: list.filter((r) => r.status === 'Warning').length,
      exceedance: list.filter((r) => r.status === 'Exceedance').length,
      bySource: ['Sensor', 'Personal Air Sampling', 'PID', 'Laboratory'].map((s) => ({ source: s, count: list.filter((r) => r.sourceType === s).length })),
    };
    return respond(config, { readings: list.map((r) => ({ ...r, locationId: byId(db.locations, r.locationId), chemicalId: byId(db.chemicals, r.chemicalId) })), summary });
  }
  if (method === 'post' && path === '/hygiene/readings') {
    const rec = { ...body, _id: uid('hyg'), status: calcHygieneStatus(Number(body.value), Number(body.oelLimit || 10)), recordedAt: new Date().toISOString(), sampledBy: actor?.fullName || 'Demo User' };
    db.hygieneReadings.unshift(rec);
    addAudit(db, actor, { action: 'CREATE', entityType: 'HygieneReading', entityName: rec.parameter, summary: `Logged ${rec.parameter} = ${rec.value} ${rec.unit}` });
    saveDb(db);
    return respond(config, { reading: rec }, 201);
  }
  if (method === 'delete' && path.startsWith('/hygiene/readings/')) {
    const id = path.split('/').pop();
    db.hygieneReadings = db.hygieneReadings.filter((r) => r._id !== id);
    saveDb(db);
    return respond(config, { message: 'Deleted' });
  }
  if (method === 'get' && path === '/hygiene/exposures') {
    let list = [...db.exposureReports];
    if (params.locationId && params.locationId !== 'all') list = list.filter((e) => e.locationId === params.locationId);
    return respond(config, { exposures: list.map((e) => ({ ...e, locationId: byId(db.locations, e.locationId), chemicalId: byId(db.chemicals, e.chemicalId) })), total: list.length });
  }
  if (method === 'post' && path === '/hygiene/exposures') {
    const exp = { ...body, _id: uid('exp'), reportCode: `EXP-${Date.now().toString().slice(-5)}`, status: 'Open', reportedBy: actor?._id };
    db.exposureReports.unshift(exp);
    addAudit(db, actor, { action: 'CREATE', entityType: 'ExposureReport', entityName: exp.reportCode, summary: `Reported ${exp.severity} ${exp.exposureType} exposure` });
    saveDb(db);
    return respond(config, { exposure: exp }, 201);
  }
  if (method === 'patch' && /^\/hygiene\/exposures\/[^/]+\/review$/.test(path)) {
    const id = path.split('/')[3];
    const exp = byId(db.exposureReports, id);
    if (!exp) return fail(config, 'Exposure report not found.', 404);
    Object.assign(exp, body, { reviewedBy: actor?._id, reviewedAt: new Date().toISOString() });
    addAudit(db, actor, { action: 'REVIEW', entityType: 'ExposureReport', entityName: exp.reportCode, summary: `Reviewed exposure ${exp.reportCode} -> ${exp.status}` });
    saveDb(db);
    return respond(config, { exposure: exp });
  }

  // --- PPE ---
  if (method === 'get' && path === '/ppe') {
    let list = [...db.ppeItems];
    const q = String(params.search || '').toLowerCase().trim();
    if (q) list = list.filter((i) => [i.name, i.sku, i.standard, i.manufacturer].some((v) => String(v || '').toLowerCase().includes(q)));
    if (params.locationId && params.locationId !== 'all') list = list.filter((i) => i.locationId === params.locationId);
    if (params.category && params.category !== 'all') list = list.filter((i) => i.category === params.category);
    const summary = {
      total: list.length,
      inStock: list.filter((i) => i.stockStatus === 'In Stock').length,
      lowStock: list.filter((i) => i.stockStatus === 'Low Stock').length,
      outOfStock: list.filter((i) => i.stockStatus === 'Out of Stock').length,
      actionRequired: list.filter((i) => i.evaluationStatus === 'Action Required').length,
      compliant: list.filter((i) => i.evaluationStatus === 'Compliant').length,
    };
    return respond(config, { items: list.map((i) => ({ ...i, locationId: byId(db.locations, i.locationId), assignedChemicals: (i.assignedChemicals || []).map((cid) => byId(db.chemicals, cid)).filter(Boolean) })), summary });
  }
  if (method === 'post' && path === '/ppe') {
    const item = { ...body, _id: uid('ppe'), stockStatus: calcPpeStatus(Number(body.stockQty), Number(body.reorderLevel)) };
    db.ppeItems.unshift(item);
    addAudit(db, actor, { action: 'CREATE', entityType: 'PpeItem', entityName: item.sku, summary: `Added PPE ${item.name}` });
    saveDb(db);
    return respond(config, { item }, 201);
  }
  if (method === 'put' && path.startsWith('/ppe/')) {
    const id = path.split('/').pop();
    const idx = db.ppeItems.findIndex((i) => i._id === id);
    if (idx < 0) return fail(config, 'PPE item not found.', 404);
    const merged = { ...db.ppeItems[idx], ...body };
    merged.stockStatus = calcPpeStatus(Number(merged.stockQty), Number(merged.reorderLevel));
    db.ppeItems[idx] = merged;
    addAudit(db, actor, { action: 'UPDATE', entityType: 'PpeItem', entityName: merged.sku, summary: `Updated PPE ${merged.name}` });
    saveDb(db);
    return respond(config, { item: merged });
  }
  if (method === 'patch' && /^\/ppe\/[^/]+\/evaluate$/.test(path)) {
    const id = path.split('/')[2];
    const item = byId(db.ppeItems, id);
    if (!item) return fail(config, 'PPE item not found.', 404);
    Object.assign(item, { condition: body.condition, evaluationStatus: body.evaluationStatus, stockQty: Number(body.stockQty), evaluationNotes: body.notes || '', lastEvaluatedAt: new Date().toISOString(), lastEvaluatedBy: actor?.fullName || 'Demo User' });
    item.stockStatus = calcPpeStatus(item.stockQty, item.reorderLevel);
    addAudit(db, actor, { action: 'EVALUATE', entityType: 'PpeItem', entityName: item.sku, summary: `Evaluated ${item.name}: ${item.evaluationStatus}` });
    saveDb(db);
    return respond(config, { item });
  }
  if (method === 'delete' && path.startsWith('/ppe/')) {
    const id = path.split('/').pop();
    db.ppeItems = db.ppeItems.filter((i) => i._id !== id);
    saveDb(db);
    return respond(config, { message: 'Deleted' });
  }

  // --- REPORTS ---
  if (method === 'get' && path === '/reports/catalog') {
    return respond(config, { reports: REPORT_CATALOG });
  }
  if (method === 'get' && path.startsWith('/reports/')) {
    const type = path.split('/').pop();
    const rep = buildReport(db, type, params.locationId);
    if (params.format === 'csv') {
      addAudit(db, actor, { action: 'EXPORT', entityType: 'Report', entityName: rep.title, summary: `Exported ${rep.title} (${rep.rows.length} rows) as CSV` });
      saveDb(db);
      return respond(config, new Blob([toCsv(rep.columns, rep.rows)], { type: 'text/csv;charset=utf-8;' }));
    }
    return respond(config, { type, ...rep, generatedAt: new Date().toISOString(), total: rep.rows.length });
  }

  // --- ADMIN ---
  if (method === 'get' && path === '/admin/organizations') return respond(config, { organizations: db.organizations });
  if (method === 'post' && path === '/admin/organizations') {
    const org = { ...body, _id: uid('org'), code: String(body.code || '').toUpperCase(), isActive: true };
    db.organizations.push(org);
    addAudit(db, actor, { action: 'CREATE', entityType: 'Organization', entityName: org.name, summary: `Created organization ${org.name}` });
    saveDb(db);
    return respond(config, { organization: org }, 201);
  }
  if (method === 'put' && path.startsWith('/admin/organizations/')) {
    const id = path.split('/').pop();
    const org = byId(db.organizations, id);
    if (org) Object.assign(org, body);
    saveDb(db);
    return respond(config, { organization: org });
  }
  if (method === 'delete' && path.startsWith('/admin/organizations/')) {
    const id = path.split('/').pop();
    db.organizations = db.organizations.filter((o) => o._id !== id);
    saveDb(db);
    return respond(config, { message: 'Deleted' });
  }

  if (method === 'get' && path === '/admin/locations') {
    return respond(config, { locations: db.locations.map((l) => ({ ...l, organizationId: byId(db.organizations, l.organizationId) })) });
  }
  if (method === 'post' && path === '/admin/locations') {
    const loc = { ...body, _id: uid('loc'), code: String(body.code || '').toUpperCase(), isActive: true };
    db.locations.push(loc);
    addAudit(db, actor, { action: 'CREATE', entityType: 'Location', entityName: loc.name, summary: `Added location ${loc.name} (${loc.code})` });
    saveDb(db);
    return respond(config, { location: { ...loc, organizationId: byId(db.organizations, loc.organizationId) } }, 201);
  }
  if (method === 'put' && path.startsWith('/admin/locations/')) {
    const id = path.split('/').pop();
    const loc = byId(db.locations, id);
    if (loc) Object.assign(loc, body);
    saveDb(db);
    return respond(config, { location: loc });
  }
  if (method === 'delete' && path.startsWith('/admin/locations/')) {
    const id = path.split('/').pop();
    db.locations = db.locations.filter((l) => l._id !== id);
    saveDb(db);
    return respond(config, { message: 'Deleted' });
  }

  if (method === 'get' && path === '/admin/users') {
    return respond(config, { users: db.users.map((u) => getSafeUser(db, u)) });
  }
  if (method === 'post' && path === '/admin/users') {
    const user = { ...body, _id: uid('usr'), demoPass: body.password || 'Demo@123', isActive: body.isActive !== false };
    delete user.password;
    db.users.push(user);
    addAudit(db, actor, { action: 'CREATE', entityType: 'User', entityName: user.fullName, summary: `Created user ${user.fullName} (${user.role})` });
    saveDb(db);
    return respond(config, { user: getSafeUser(db, user) }, 201);
  }
  if (method === 'put' && path.startsWith('/admin/users/')) {
    const id = path.split('/').pop();
    const user = byId(db.users, id);
    if (user) {
      Object.assign(user, body);
      if (body.password) user.demoPass = body.password;
      delete user.password;
    }
    saveDb(db);
    return respond(config, { user: getSafeUser(db, user) });
  }
  if (method === 'delete' && path.startsWith('/admin/users/')) {
    const id = path.split('/').pop();
    db.users = db.users.filter((u) => u._id !== id);
    saveDb(db);
    return respond(config, { message: 'Deleted' });
  }

  if (method === 'get' && path === '/admin/audit-logs') {
    let list = [...db.auditLogs];
    if (params.action && params.action !== 'all') list = list.filter((l) => l.action === params.action);
    if (params.entityType && params.entityType !== 'all') list = list.filter((l) => l.entityType === params.entityType);
    const q = String(params.search || '').toLowerCase().trim();
    if (q) list = list.filter((l) => [l.actorName, l.entityName, l.summary].some((v) => String(v || '').toLowerCase().includes(q)));
    return respond(config, { logs: list, total: list.length });
  }

  return fail(config, `Mock endpoint not implemented: ${method.toUpperCase()} ${path}`, 404);
}
