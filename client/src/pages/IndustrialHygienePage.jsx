import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Wind, AlertTriangle, Plus, Trash2, CheckCircle2, Activity } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Badge from '../components/Badge.jsx';
import Modal from '../components/Modal.jsx';
import StatCard from '../components/StatCard.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDate, formatDateTime, extractErrorMessage } from '../utils/format.js';

const SOURCES = ['Sensor', 'Personal Air Sampling', 'PID', 'Laboratory'];

export default function IndustrialHygienePage() {
  const { can, locations, selectedLocationId } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState(searchParams.get('tab') === 'exposures' ? 'exposures' : 'monitoring');
  const [readings, setReadings] = useState([]);
  const [summary, setSummary] = useState({ total: 0, normal: 0, warning: 0, exceedance: 0, bySource: [] });
  const [exposures, setExposures] = useState([]);
  const [chemicals, setChemicals] = useState([]);
  const [sourceFilter, setSourceFilter] = useState('all');

  const [readingModal, setReadingModal] = useState(false);
  const [readingForm, setReadingForm] = useState({
    locationId: '',
    chemicalId: '',
    sourceType: 'Sensor',
    parameter: '',
    sensorId: '',
    zone: '',
    value: '',
    unit: 'ppm',
    oelLimit: 10,
    sampledBy: '',
    notes: '',
  });

  const [exposureModal, setExposureModal] = useState(false);
  const [exposureForm, setExposureForm] = useState({
    locationId: '',
    chemicalId: '',
    chemicalName: '',
    affectedPerson: '',
    department: '',
    exposureType: 'Inhalation',
    durationMinutes: 5,
    severity: 'Moderate',
    dateOccurred: new Date().toISOString().slice(0, 10),
    symptoms: '',
    immediateAction: '',
    medicalFollowUp: false,
  });

  const [reviewExp, setReviewExp] = useState(null);
  const [reviewForm, setReviewForm] = useState({ status: 'Reviewed', reviewerNotes: '', medicalFollowUp: false });

  const fetchData = useCallback(async () => {
    try {
      const [rRes, eRes] = await Promise.all([
        api.get('/hygiene/readings', { params: { locationId: selectedLocationId, sourceType: sourceFilter } }),
        api.get('/hygiene/exposures', { params: { locationId: selectedLocationId } }),
      ]);
      setReadings(rRes.data.readings || []);
      setSummary(rRes.data.summary || { total: 0, normal: 0, warning: 0, exceedance: 0, bySource: [] });
      setExposures(eRes.data.exposures || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }, [selectedLocationId, sourceFilter, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    api.get('/chemicals').then(({ data }) => setChemicals(data.chemicals || [])).catch(() => {});
  }, []);

  const submitReading = async (e) => {
    e.preventDefault();
    try {
      await api.post('/hygiene/readings', {
        ...readingForm,
        value: Number(readingForm.value),
        oelLimit: Number(readingForm.oelLimit),
      });
      toast.success('Air quality reading logged.');
      setReadingModal(false);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const deleteReading = async (id) => {
    if (!window.confirm('Delete this monitoring reading?')) return;
    try {
      await api.delete(`/hygiene/readings/${id}`);
      toast.success('Reading removed.');
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const submitExposure = async (e) => {
    e.preventDefault();
    try {
      await api.post('/hygiene/exposures', {
        ...exposureForm,
        durationMinutes: Number(exposureForm.durationMinutes),
      });
      toast.success('Exposure report submitted for EHS review.');
      setExposureModal(false);
      setTab('exposures');
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/hygiene/exposures/${reviewExp._id}/review`, reviewForm);
      toast.success(`Updated ${reviewExp.reportCode} to ${reviewForm.status}`);
      setReviewExp(null);
      fetchData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const chartData = readings.slice(0, 8).map((r) => ({
    name: r.parameter.length > 14 ? `${r.parameter.slice(0, 12)}…` : r.parameter,
    measured: Number(((r.value / (r.oelLimit || 1)) * 100).toFixed(1)),
    limit: 100,
  }));

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Monitoring Records" value={summary.total} subtitle="Sensors, PID, Lab & Personal" icon={Activity} accent="blue" />
        <StatCard title="Within Limit (Normal)" value={summary.normal} subtitle="Below action level" icon={Wind} accent="emerald" />
        <StatCard title="Warning (≥50% OEL)" value={summary.warning} subtitle="Monitor closely" icon={AlertTriangle} accent="amber" />
        <StatCard title="OEL Exceedances" value={summary.exceedance} subtitle={`${exposures.filter((e) => e.status === 'Open').length} open exposure reports`} icon={AlertTriangle} accent="rose" />
      </div>

      {/* Tabs & Action Bar */}
      <div className="card p-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab('monitoring')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === 'monitoring' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Air Quality Monitoring
          </button>
          <button
            type="button"
            onClick={() => setTab('exposures')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === 'exposures' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Exposure Review ({exposures.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {can('hygiene:write') && (
            <button
              type="button"
              onClick={() => {
                setReadingForm((p) => ({ ...p, locationId: selectedLocationId !== 'all' ? selectedLocationId : locations[0]?._id || '' }));
                setReadingModal(true);
              }}
              className="btn-secondary"
            >
              <Plus className="h-4 w-4" /> Log Air Reading
            </button>
          )}
          {can('exposure:report') && (
            <button
              type="button"
              onClick={() => {
                setExposureForm((p) => ({ ...p, locationId: selectedLocationId !== 'all' ? selectedLocationId : locations[0]?._id || '' }));
                setExposureModal(true);
              }}
              className="btn-primary"
            >
              <AlertTriangle className="h-4 w-4" /> Report Exposure
            </button>
          )}
        </div>
      </div>

      {tab === 'monitoring' ? (
        <div className="space-y-5">
          {/* Source Filter Pills + % of OEL Chart */}
          <div className="grid gap-5 xl:grid-cols-3">
            <div className="card p-5 xl:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Exposure Level vs OEL (% of Limit)</h3>
                  <p className="text-xs text-slate-500">100% represents the Occupational Exposure Limit</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSourceFilter('all')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ${sourceFilter === 'all' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}
                  >
                    All Sources
                  </button>
                  {SOURCES.map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setSourceFilter(src)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${sourceFilter === src ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}
                    >
                      {src}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="measured" name="% of OEL" fill="#0d9488" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="limit" name="OEL (100%)" fill="#e2e8f0" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900">Data Sources</h3>
              <p className="text-xs text-slate-500">Origin of air monitoring readings</p>
              <div className="mt-4 space-y-3">
                {summary.bySource?.map((s) => {
                  const pct = summary.total ? Math.round((s.count / summary.total) * 100) : 0;
                  return (
                    <div key={s.source}>
                      <div className="flex justify-between text-xs font-medium text-slate-700">
                        <span>{s.source}</span>
                        <span className="tabular-nums">{s.count} ({pct}%)</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Readings Table */}
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="th">Source</th>
                    <th className="th">Parameter / Sensor</th>
                    <th className="th">Location & Zone</th>
                    <th className="th">Measured</th>
                    <th className="th">OEL Limit</th>
                    <th className="th">Status</th>
                    <th className="th">Recorded</th>
                    <th className="th text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {readings.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="td">
                        <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{r.sourceType}</span>
                      </td>
                      <td className="td">
                        <p className="font-semibold text-slate-900">{r.parameter}</p>
                        <p className="font-mono text-[11px] text-slate-500">{r.sensorId || r.sampledBy}</p>
                      </td>
                      <td className="td">
                        <p className="text-xs font-semibold text-slate-800">{r.locationId?.code || '—'}</p>
                        <p className="text-[11px] text-slate-500">{r.zone || r.locationId?.name}</p>
                      </td>
                      <td className="td font-mono font-bold tabular-nums">{r.value} {r.unit}</td>
                      <td className="td font-mono text-xs text-slate-600 tabular-nums">{r.oelLimit} {r.unit}</td>
                      <td className="td"><Badge value={r.status} /></td>
                      <td className="td text-xs text-slate-500 whitespace-nowrap">{formatDateTime(r.recordedAt)}</td>
                      <td className="td text-right">
                        {can('hygiene:delete') && (
                          <button type="button" onClick={() => deleteReading(r._id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="th">Report</th>
                  <th className="th">Date</th>
                  <th className="th">Chemical & Location</th>
                  <th className="th">Affected Person</th>
                  <th className="th">Type</th>
                  <th className="th">Severity</th>
                  <th className="th">Status</th>
                  <th className="th text-right">Review</th>
                </tr>
              </thead>
              <tbody>
                {exposures.length === 0 ? (
                  <tr><td colSpan={8} className="td text-center py-10 text-slate-400">No exposure reports logged.</td></tr>
                ) : (
                  exposures.map((exp) => (
                    <tr key={exp._id} className="hover:bg-slate-50/70">
                      <td className="td font-mono text-xs font-semibold text-slate-700">{exp.reportCode}</td>
                      <td className="td text-xs text-slate-600 whitespace-nowrap">{formatDate(exp.dateOccurred)}</td>
                      <td className="td">
                        <p className="font-semibold text-slate-900">{exp.chemicalId?.name || exp.chemicalName || '—'}</p>
                        <p className="text-[11px] text-slate-500">{exp.locationId?.code || '—'}</p>
                      </td>
                      <td className="td">
                        <p className="text-sm text-slate-800">{exp.affectedPerson}</p>
                        <p className="text-[11px] text-slate-500">{exp.department || '—'}</p>
                      </td>
                      <td className="td text-xs">{exp.exposureType}</td>
                      <td className="td"><Badge value={exp.severity} /></td>
                      <td className="td"><Badge value={exp.status} /></td>
                      <td className="td text-right">
                        {can('exposure:review') ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewExp(exp);
                              setReviewForm({
                                status: exp.status === 'Open' ? 'Under Investigation' : 'Closed',
                                reviewerNotes: exp.reviewerNotes || '',
                                medicalFollowUp: Boolean(exp.medicalFollowUp),
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Review
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">View only</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Log Reading Modal */}
      <Modal
        open={readingModal}
        onClose={() => setReadingModal(false)}
        title="Log Air Quality Monitoring Reading"
        subtitle="Record data from building sensors, personal air sampling, PID, or laboratory analysis"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setReadingModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="reading-form" className="btn-primary">Save Reading</button>
          </>
        }
      >
        <form id="reading-form" onSubmit={submitReading} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Data Source *</label>
            <select className="input" value={readingForm.sourceType} onChange={(e) => setReadingForm({ ...readingForm, sourceType: e.target.value })}>
              {SOURCES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Location *</label>
            <select required className="input" value={readingForm.locationId} onChange={(e) => setReadingForm({ ...readingForm, locationId: e.target.value })}>
              <option value="">Select location</option>
              {locations.map((l) => <option key={l._id} value={l._id}>{l.code} — {l.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Parameter *</label>
            <input required className="input" placeholder="e.g. TVOC, HCl Vapor, PM2.5" value={readingForm.parameter} onChange={(e) => setReadingForm({ ...readingForm, parameter: e.target.value })} />
          </div>
          <div>
            <label className="label">Sensor / Sample ID</label>
            <input className="input font-mono" placeholder="SENS-01 / PAS-12" value={readingForm.sensorId} onChange={(e) => setReadingForm({ ...readingForm, sensorId: e.target.value })} />
          </div>
          <div>
            <label className="label">Measured Value *</label>
            <input required type="number" step="any" className="input" value={readingForm.value} onChange={(e) => setReadingForm({ ...readingForm, value: e.target.value })} />
          </div>
          <div>
            <label className="label">OEL Limit *</label>
            <input required type="number" step="any" className="input" value={readingForm.oelLimit} onChange={(e) => setReadingForm({ ...readingForm, oelLimit: e.target.value })} />
          </div>
          <div>
            <label className="label">Unit</label>
            <input className="input" value={readingForm.unit} onChange={(e) => setReadingForm({ ...readingForm, unit: e.target.value })} />
          </div>
          <div>
            <label className="label">Zone</label>
            <input className="input" value={readingForm.zone} onChange={(e) => setReadingForm({ ...readingForm, zone: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Related Chemical (Optional)</label>
            <select className="input" value={readingForm.chemicalId} onChange={(e) => setReadingForm({ ...readingForm, chemicalId: e.target.value })}>
              <option value="">— None —</option>
              {chemicals.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.casNumber})</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Notes</label>
            <textarea rows={2} className="input" value={readingForm.notes} onChange={(e) => setReadingForm({ ...readingForm, notes: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Report Exposure Modal */}
      <Modal
        open={exposureModal}
        onClose={() => setExposureModal(false)}
        title="Report Chemical Exposure Incident"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setExposureModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="exposure-form" className="btn-primary">Submit Report</button>
          </>
        }
      >
        <form id="exposure-form" onSubmit={submitExposure} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Location *</label>
            <select required className="input" value={exposureForm.locationId} onChange={(e) => setExposureForm({ ...exposureForm, locationId: e.target.value })}>
              <option value="">Select location</option>
              {locations.map((l) => <option key={l._id} value={l._id}>{l.code} — {l.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Date Occurred *</label>
            <input required type="date" className="input" value={exposureForm.dateOccurred} onChange={(e) => setExposureForm({ ...exposureForm, dateOccurred: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Chemical Involved</label>
            <select
              className="input"
              value={exposureForm.chemicalId}
              onChange={(e) => {
                const c = chemicals.find((x) => x._id === e.target.value);
                setExposureForm({ ...exposureForm, chemicalId: e.target.value, chemicalName: c?.name || '' });
              }}
            >
              <option value="">— Select chemical —</option>
              {chemicals.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.casNumber})</option>)}
            </select>
          </div>
          <div>
            <label className="label">Affected Person *</label>
            <input required className="input" value={exposureForm.affectedPerson} onChange={(e) => setExposureForm({ ...exposureForm, affectedPerson: e.target.value })} />
          </div>
          <div>
            <label className="label">Department</label>
            <input className="input" value={exposureForm.department} onChange={(e) => setExposureForm({ ...exposureForm, department: e.target.value })} />
          </div>
          <div>
            <label className="label">Exposure Type</label>
            <select className="input" value={exposureForm.exposureType} onChange={(e) => setExposureForm({ ...exposureForm, exposureType: e.target.value })}>
              {['Inhalation', 'Skin Contact', 'Eye Contact', 'Ingestion', 'Spill / Vapor', 'Other'].map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Severity</label>
            <select className="input" value={exposureForm.severity} onChange={(e) => setExposureForm({ ...exposureForm, severity: e.target.value })}>
              {['Minor', 'Moderate', 'Serious', 'Critical'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Symptoms Observed</label>
            <textarea rows={2} className="input" value={exposureForm.symptoms} onChange={(e) => setExposureForm({ ...exposureForm, symptoms: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Immediate Action Taken</label>
            <textarea rows={2} className="input" value={exposureForm.immediateAction} onChange={(e) => setExposureForm({ ...exposureForm, immediateAction: e.target.value })} />
          </div>
          <label className="sm:col-span-2 flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={exposureForm.medicalFollowUp}
              onChange={(e) => setExposureForm({ ...exposureForm, medicalFollowUp: e.target.checked })}
              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Medical follow-up required
          </label>
        </form>
      </Modal>

      {/* Review Exposure Modal */}
      <Modal
        open={Boolean(reviewExp)}
        onClose={() => setReviewExp(null)}
        title={`Review Exposure ${reviewExp?.reportCode || ''}`}
        subtitle={reviewExp ? `${reviewExp.affectedPerson} • ${reviewExp.exposureType}` : ''}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setReviewExp(null)} className="btn-secondary">Cancel</button>
            <button type="submit" form="exp-review-form" className="btn-primary">Update Review</button>
          </>
        }
      >
        <form id="exp-review-form" onSubmit={submitReview} className="space-y-4">
          {reviewExp && (
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 border border-slate-200">
              <p><strong>Symptoms:</strong> {reviewExp.symptoms || '—'}</p>
              <p className="mt-1"><strong>Immediate Action:</strong> {reviewExp.immediateAction || '—'}</p>
            </div>
          )}
          <div>
            <label className="label">Status</label>
            <select className="input" value={reviewForm.status} onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}>
              <option value="Open">Open</option>
              <option value="Under Investigation">Under Investigation</option>
              <option value="Reviewed">Reviewed</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
          <div>
            <label className="label">Reviewer Notes</label>
            <textarea rows={3} className="input" value={reviewForm.reviewerNotes} onChange={(e) => setReviewForm({ ...reviewForm, reviewerNotes: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={reviewForm.medicalFollowUp}
              onChange={(e) => setReviewForm({ ...reviewForm, medicalFollowUp: e.target.checked })}
            />
            Medical follow-up required
          </label>
        </form>
      </Modal>
    </div>
  );
}
