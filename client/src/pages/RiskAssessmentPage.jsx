import React, { useEffect, useState, useCallback } from 'react';
import { Search, Plus, Edit2, Trash2, ShieldAlert } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Badge from '../components/Badge.jsx';
import Modal from '../components/Modal.jsx';
import RiskMatrix from '../components/RiskMatrix.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDate, extractErrorMessage, parseCsvList } from '../utils/format.js';

const EMPTY_FORM = {
  assessmentCode: '',
  chemicalId: '',
  locationId: '',
  activity: 'Routine handling & storage',
  exposureRoutes: 'Inhalation, Skin Contact',
  hazardDescription: '',
  likelihood: 2,
  severity: 3,
  existingControls: '',
  recommendedControls: '',
  requiredPpe: '',
  residualLikelihood: 1,
  residualSeverity: 3,
  status: 'Active',
  nextReviewDate: '',
  notes: '',
};

function calcLevel(score) {
  if (score >= 16) return 'Critical';
  if (score >= 10) return 'High';
  if (score >= 5) return 'Medium';
  return 'Low';
}

export default function RiskAssessmentPage() {
  const { can, locations, selectedLocationId } = useAuth();
  const toast = useToast();

  const [assessments, setAssessments] = useState([]);
  const [matrix, setMatrix] = useState([]);
  const [chemicals, setChemicals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('all');
  const [matrixFilter, setMatrixFilter] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchAssessments = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/risks', {
        params: {
          search,
          locationId: selectedLocationId,
          riskLevel: riskFilter,
        },
      });
      setAssessments(data.assessments || []);
      setMatrix(data.matrix || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, selectedLocationId, riskFilter, toast]);

  useEffect(() => {
    const t = setTimeout(fetchAssessments, 180);
    return () => clearTimeout(t);
  }, [fetchAssessments]);

  useEffect(() => {
    api.get('/chemicals').then(({ data }) => setChemicals(data.chemicals || [])).catch(() => {});
  }, []);

  const visibleAssessments = matrixFilter
    ? assessments.filter((a) => a.likelihood === matrixFilter.likelihood && a.severity === matrixFilter.severity)
    : assessments;

  const openCreate = () => {
    setEditing(null);
    const next = new Date();
    next.setFullYear(next.getFullYear() + 1);
    setForm({
      ...EMPTY_FORM,
      locationId: selectedLocationId !== 'all' ? selectedLocationId : locations[0]?._id || '',
      nextReviewDate: next.toISOString().slice(0, 10),
    });
    setFormOpen(true);
  };

  const openEdit = (a) => {
    setEditing(a);
    setForm({
      assessmentCode: a.assessmentCode || '',
      chemicalId: a.chemicalId?._id || a.chemicalId || '',
      locationId: a.locationId?._id || a.locationId || '',
      activity: a.activity || '',
      exposureRoutes: (a.exposureRoutes || []).join(', '),
      hazardDescription: a.hazardDescription || '',
      likelihood: a.likelihood || 2,
      severity: a.severity || 2,
      existingControls: (a.existingControls || []).join(', '),
      recommendedControls: (a.recommendedControls || []).join(', '),
      requiredPpe: (a.requiredPpe || []).join(', '),
      residualLikelihood: a.residualLikelihood || 1,
      residualSeverity: a.residualSeverity || 2,
      status: a.status || 'Active',
      nextReviewDate: a.nextReviewDate ? a.nextReviewDate.slice(0, 10) : '',
      notes: a.notes || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        likelihood: Number(form.likelihood),
        severity: Number(form.severity),
        residualLikelihood: Number(form.residualLikelihood),
        residualSeverity: Number(form.residualSeverity),
        exposureRoutes: parseCsvList(form.exposureRoutes),
        existingControls: parseCsvList(form.existingControls),
        recommendedControls: parseCsvList(form.recommendedControls),
        requiredPpe: parseCsvList(form.requiredPpe),
      };
      if (editing) {
        await api.put(`/risks/${editing._id}`, payload);
        toast.success(`Updated ${editing.assessmentCode}`);
      } else {
        await api.post('/risks', payload);
        toast.success('Risk assessment created.');
      }
      setFormOpen(false);
      fetchAssessments();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (a) => {
    if (!window.confirm(`Delete risk assessment ${a.assessmentCode}?`)) return;
    try {
      await api.delete(`/risks/${a._id}`);
      toast.success('Risk assessment deleted.');
      fetchAssessments();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const inherentScore = Number(form.likelihood) * Number(form.severity);
  const residualScore = Number(form.residualLikelihood) * Number(form.residualSeverity);

  return (
    <div className="space-y-5">
      {/* Top 5x5 Matrix + Summary */}
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Interactive 5×5 Chemical Risk Matrix</h3>
              <p className="text-xs text-slate-500">Click any cell to filter the assessments table below</p>
            </div>
            {matrixFilter && (
              <button
                type="button"
                onClick={() => setMatrixFilter(null)}
                className="text-xs font-medium text-brand-700 hover:underline"
              >
                Clear cell filter (L{matrixFilter.likelihood}×S{matrixFilter.severity})
              </button>
            )}
          </div>
          <RiskMatrix
            matrix={matrix}
            activeFilter={matrixFilter}
            onCellClick={(likelihood, severity) =>
              setMatrixFilter((prev) =>
                prev?.likelihood === likelihood && prev?.severity === severity ? null : { likelihood, severity }
              )
            }
          />
        </div>

        <div className="card p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Risk Profile Summary</h3>
            <p className="text-xs text-slate-500">Across currently scoped location</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {['Critical', 'High', 'Medium', 'Low'].map((lvl) => {
                const count = assessments.filter((a) => a.riskLevel === lvl).length;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setRiskFilter(riskFilter === lvl ? 'all' : lvl)}
                    className={`rounded-xl border p-3 text-left transition ${
                      riskFilter === lvl ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-2xl font-bold tabular-nums text-slate-900">{count}</p>
                    <Badge value={lvl} className="mt-1" />
                  </button>
                );
              })}
            </div>
          </div>
          {can('risk:write') && (
            <button type="button" onClick={openCreate} className="btn-primary w-full">
              <Plus className="h-4 w-4" /> New Risk Assessment
            </button>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chemical, CAS, code, or activity…"
            className="input pl-9"
          />
        </div>
        <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="input sm:w-44">
          <option value="all">All Risk Levels</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">Code</th>
                <th className="th">Chemical</th>
                <th className="th">Location & Activity</th>
                <th className="th">Inherent Score</th>
                <th className="th">Residual Score</th>
                <th className="th">Required PPE</th>
                <th className="th">Next Review</th>
                <th className="th">Status</th>
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="td text-center py-10 text-slate-400">Loading risk assessments…</td></tr>
              ) : visibleAssessments.length === 0 ? (
                <tr>
                  <td colSpan={9} className="td text-center py-12">
                    <ShieldAlert className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm text-slate-500">No risk assessments match the current filters.</p>
                  </td>
                </tr>
              ) : (
                visibleAssessments.map((a) => (
                  <tr key={a._id} className="hover:bg-slate-50/70">
                    <td className="td font-mono text-xs font-semibold text-slate-700">{a.assessmentCode}</td>
                    <td className="td">
                      <p className="font-semibold text-slate-900">{a.chemicalId?.name || '—'}</p>
                      <p className="font-mono text-xs text-slate-500">{a.chemicalId?.casNumber || ''}</p>
                    </td>
                    <td className="td max-w-xs">
                      <p className="text-xs font-semibold text-slate-800">{a.locationId?.code || '—'}</p>
                      <p className="truncate text-xs text-slate-500">{a.activity}</p>
                    </td>
                    <td className="td">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold tabular-nums">{a.likelihood}×{a.severity}={a.riskScore}</span>
                        <Badge value={a.riskLevel} />
                      </div>
                    </td>
                    <td className="td">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs tabular-nums">{a.residualScore}</span>
                        <Badge value={a.residualLevel} />
                      </div>
                    </td>
                    <td className="td max-w-[200px]">
                      <div className="flex flex-wrap gap-1">
                        {(a.requiredPpe || []).slice(0, 2).map((p) => (
                          <span key={p} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">{p}</span>
                        ))}
                        {a.requiredPpe?.length > 2 && <span className="text-[10px] text-slate-400">+{a.requiredPpe.length - 2}</span>}
                      </div>
                    </td>
                    <td className="td text-xs text-slate-600 whitespace-nowrap">{formatDate(a.nextReviewDate)}</td>
                    <td className="td"><Badge value={a.status} /></td>
                    <td className="td text-right">
                      <div className="inline-flex items-center gap-1">
                        {can('risk:write') && (
                          <button type="button" onClick={() => openEdit(a)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700">
                            <Edit2 className="h-4 w-4" />
                          </button>
                        )}
                        {can('risk:delete') && (
                          <button type="button" onClick={() => handleDelete(a)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.assessmentCode}` : 'Create Chemical Risk Assessment'}
        subtitle="Scores automatically compute from Likelihood (1–5) × Severity (1–5)"
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="risk-form" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Save Assessment'}
            </button>
          </>
        }
      >
        <form id="risk-form" onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label">Chemical *</label>
            <select required className="input" value={form.chemicalId} onChange={(e) => setForm({ ...form, chemicalId: e.target.value })}>
              <option value="">Select chemical</option>
              {chemicals.map((c) => (
                <option key={c._id} value={c._id}>{c.name} ({c.casNumber})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Location *</label>
            <select required className="input" value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })}>
              <option value="">Select location</option>
              {locations.map((l) => (
                <option key={l._id} value={l._id}>{l.code} — {l.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="Active">Active</option>
              <option value="Review Required">Review Required</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="label">Activity / Task *</label>
            <input required className="input" value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })} />
          </div>
          <div>
            <label className="label">Next Review Date</label>
            <input type="date" className="input" value={form.nextReviewDate} onChange={(e) => setForm({ ...form, nextReviewDate: e.target.value })} />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-slate-200 bg-slate-50 p-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase text-slate-700">Inherent Risk</p>
                <Badge value={calcLevel(inherentScore)} label={`Score ${inherentScore} — ${calcLevel(inherentScore)}`} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Likelihood (1–5)</label>
                  <input type="number" min="1" max="5" className="input" value={form.likelihood} onChange={(e) => setForm({ ...form, likelihood: e.target.value })} />
                </div>
                <div>
                  <label className="label">Severity (1–5)</label>
                  <input type="number" min="1" max="5" className="input" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase text-slate-700">Residual Risk (After Controls)</p>
                <Badge value={calcLevel(residualScore)} label={`Score ${residualScore} — ${calcLevel(residualScore)}`} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Likelihood (1–5)</label>
                  <input type="number" min="1" max="5" className="input" value={form.residualLikelihood} onChange={(e) => setForm({ ...form, residualLikelihood: e.target.value })} />
                </div>
                <div>
                  <label className="label">Severity (1–5)</label>
                  <input type="number" min="1" max="5" className="input" value={form.residualSeverity} onChange={(e) => setForm({ ...form, residualSeverity: e.target.value })} />
                </div>
              </div>
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">Exposure Routes (comma-separated)</label>
            <input className="input" value={form.exposureRoutes} onChange={(e) => setForm({ ...form, exposureRoutes: e.target.value })} />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">Hazard Description</label>
            <textarea rows={2} className="input" value={form.hazardDescription} onChange={(e) => setForm({ ...form, hazardDescription: e.target.value })} />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">Existing Controls (comma-separated)</label>
            <input className="input" value={form.existingControls} onChange={(e) => setForm({ ...form, existingControls: e.target.value })} />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">Recommended Controls (comma-separated)</label>
            <input className="input" value={form.recommendedControls} onChange={(e) => setForm({ ...form, recommendedControls: e.target.value })} />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">Required PPE (comma-separated)</label>
            <input className="input" value={form.requiredPpe} onChange={(e) => setForm({ ...form, requiredPpe: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
