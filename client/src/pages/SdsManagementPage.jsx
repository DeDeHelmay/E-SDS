import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Download,
  CheckCircle2,
  Upload,
  FileText,
} from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Badge from '../components/Badge.jsx';
import Modal from '../components/Modal.jsx';
import GhsPictograms from '../components/GhsPictograms.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDate, formatBytes, extractErrorMessage, GHS_LIST } from '../utils/format.js';

const EMPTY_FORM = {
  title: '',
  documentNumber: '',
  chemicalId: '',
  chemicalName: '',
  casNumber: '',
  supplier: '',
  version: '1.0',
  language: 'English',
  revisionDate: new Date().toISOString().slice(0, 10),
  nextReviewDate: '',
  reviewStatus: 'Needs Review',
  signalWord: 'Warning',
  ghsPictograms: [],
  locationIds: [],
  externalUrl: '',
  reviewNotes: '',
};

export default function SdsManagementPage() {
  const { can, locations, selectedLocationId } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [documents, setDocuments] = useState([]);
  const [chemicals, setChemicals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [pdfFile, setPdfFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const [viewDoc, setViewDoc] = useState(null);
  const [reviewDoc, setReviewDoc] = useState(null);
  const [reviewForm, setReviewForm] = useState({ reviewStatus: 'Approved', reviewNotes: '', nextReviewDate: '' });

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/sds', {
        params: {
          search,
          reviewStatus: statusFilter,
          locationId: selectedLocationId,
        },
      });
      setDocuments(data.documents || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, selectedLocationId, toast]);

  useEffect(() => {
    const t = setTimeout(fetchDocs, 180);
    return () => clearTimeout(t);
  }, [fetchDocs]);

  useEffect(() => {
    api.get('/chemicals').then(({ data }) => setChemicals(data.chemicals || [])).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setPdfFile(null);
    const next = new Date();
    next.setFullYear(next.getFullYear() + 3);
    setForm({
      ...EMPTY_FORM,
      nextReviewDate: next.toISOString().slice(0, 10),
      locationIds: selectedLocationId !== 'all' ? [selectedLocationId] : [],
    });
    setFormOpen(true);
  };

  const openEdit = (doc) => {
    setEditing(doc);
    setPdfFile(null);
    setForm({
      title: doc.title || '',
      documentNumber: doc.documentNumber || '',
      chemicalId: doc.chemicalId?._id || doc.chemicalId || '',
      chemicalName: doc.chemicalName || '',
      casNumber: doc.casNumber || '',
      supplier: doc.supplier || '',
      version: doc.version || '1.0',
      language: doc.language || 'English',
      revisionDate: doc.revisionDate ? doc.revisionDate.slice(0, 10) : '',
      nextReviewDate: doc.nextReviewDate ? doc.nextReviewDate.slice(0, 10) : '',
      reviewStatus: doc.reviewStatus || 'Needs Review',
      signalWord: doc.signalWord || 'Warning',
      ghsPictograms: doc.ghsPictograms || [],
      locationIds: (doc.locationIds || []).map((l) => l._id || l),
      externalUrl: doc.externalUrl || '',
      reviewNotes: doc.reviewNotes || '',
    });
    setFormOpen(true);
  };

  const handleSelectChemical = (chemId) => {
    const found = chemicals.find((c) => c._id === chemId);
    if (!found) {
      setForm((prev) => ({ ...prev, chemicalId: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      chemicalId: found._id,
      chemicalName: found.name,
      casNumber: found.casNumber,
      supplier: prev.supplier || found.supplier || '',
      title: prev.title || `SDS — ${found.name}`,
      signalWord: found.signalWord || 'Warning',
      ghsPictograms: found.ghsPictograms || [],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (Array.isArray(v)) fd.append(k, JSON.stringify(v));
        else fd.append(k, v ?? '');
      });
      if (pdfFile) fd.append('file', pdfFile);

      if (editing) {
        await api.put(`/sds/${editing._id}`, fd);
        toast.success(`Updated ${form.documentNumber || form.title}`);
      } else {
        await api.post('/sds', fd);
        toast.success(`Uploaded SDS ${form.title}`);
      }
      setFormOpen(false);
      fetchDocs();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/sds/${reviewDoc._id}/review`, reviewForm);
      toast.success(`Marked ${reviewDoc.documentNumber} as ${reviewForm.reviewStatus}`);
      setReviewDoc(null);
      fetchDocs();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete SDS document ${doc.documentNumber} (${doc.title})?`)) return;
    try {
      await api.delete(`/sds/${doc._id}`);
      toast.success('SDS document deleted.');
      fetchDocs();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SDS title, code, chemical, or CAS…"
                className="input pl-9"
              />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input sm:w-48">
              <option value="all">All Review Statuses</option>
              <option value="Approved">Approved</option>
              <option value="Needs Review">Needs Review</option>
              <option value="Expired">Expired</option>
              <option value="Draft">Draft</option>
            </select>
          </div>

          {can('sds:write') && (
            <button type="button" onClick={openCreate} className="btn-primary shrink-0">
              <Plus className="h-4 w-4" /> Upload SDS
            </button>
          )}
        </div>
      </div>

      {/* SDS Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">SDS Document</th>
                <th className="th">Chemical / CAS</th>
                <th className="th">Version</th>
                <th className="th">Revision Date</th>
                <th className="th">Next Review</th>
                <th className="th">Status</th>
                <th className="th">PDF File</th>
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="td text-center py-10 text-slate-400">Loading SDS library…</td>
                </tr>
              ) : documents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="td text-center py-12">
                    <FileText className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm text-slate-500">No SDS documents found.</p>
                  </td>
                </tr>
              ) : (
                documents.map((doc) => (
                  <tr key={doc._id} className="hover:bg-slate-50/70">
                    <td className="td">
                      <p className="font-mono text-xs font-semibold text-brand-700">{doc.documentNumber}</p>
                      <p className="text-sm font-medium text-slate-900">{doc.title}</p>
                    </td>
                    <td className="td">
                      <p className="text-sm text-slate-800">{doc.chemicalName}</p>
                      <p className="font-mono text-xs text-slate-500">{doc.casNumber}</p>
                    </td>
                    <td className="td font-mono text-xs">v{doc.version}</td>
                    <td className="td text-xs text-slate-600 whitespace-nowrap">{formatDate(doc.revisionDate)}</td>
                    <td className="td text-xs text-slate-600 whitespace-nowrap">{formatDate(doc.nextReviewDate)}</td>
                    <td className="td"><Badge value={doc.reviewStatus} /></td>
                    <td className="td">
                      {doc.fileName ? (
                        <a
                          href={`/api/sds/${doc._id}/download`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" /> PDF ({formatBytes(doc.fileSize)})
                        </a>
                      ) : doc.externalUrl ? (
                        <a href={doc.externalUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-sky-700 hover:underline">
                          External Link
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">Digital Summary</span>
                      )}
                    </td>
                    <td className="td text-right">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => setViewDoc(doc)} title="View SDS details" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                          <Eye className="h-4 w-4" />
                        </button>
                        {can('sds:review') && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewDoc(doc);
                              const next = new Date();
                              next.setFullYear(next.getFullYear() + 3);
                              setReviewForm({
                                reviewStatus: 'Approved',
                                reviewNotes: doc.reviewNotes || '',
                                nextReviewDate: next.toISOString().slice(0, 10),
                              });
                            }}
                            title="Review / Approve SDS"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        )}
                        {can('sds:write') && (
                          <button type="button" onClick={() => openEdit(doc)} title="Edit SDS" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700">
                            <Edit2 className="h-4 w-4" />
                          </button>
                        )}
                        {can('sds:delete') && (
                          <button type="button" onClick={() => handleDelete(doc)} title="Delete SDS" className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700">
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

      {/* View SDS Modal */}
      <Modal
        open={Boolean(viewDoc)}
        onClose={() => setViewDoc(null)}
        title={viewDoc?.title || ''}
        subtitle={viewDoc ? `${viewDoc.documentNumber} • Version ${viewDoc.version} • CAS ${viewDoc.casNumber}` : ''}
        size="lg"
        footer={
          <>
            {viewDoc?.fileName && (
              <a href={`/api/sds/${viewDoc._id}/download`} className="btn-secondary">
                <Download className="h-4 w-4" /> Download PDF
              </a>
            )}
            <button type="button" onClick={() => setViewDoc(null)} className="btn-primary">Close</button>
          </>
        }
      >
        {viewDoc && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge value={viewDoc.reviewStatus} />
              <Badge value={viewDoc.signalWord} label={`Signal: ${viewDoc.signalWord}`} />
              <span className="text-xs text-slate-500">Supplier: {viewDoc.supplier || '—'}</span>
            </div>

            <GhsPictograms codes={viewDoc.ghsPictograms} size={32} showLabels />

            <div className="grid gap-3 sm:grid-cols-3 rounded-xl bg-slate-50 p-4 border border-slate-200/70">
              <div><p className="text-xs text-slate-500">Revision Date</p><p className="font-medium">{formatDate(viewDoc.revisionDate)}</p></div>
              <div><p className="text-xs text-slate-500">Next Review</p><p className="font-medium">{formatDate(viewDoc.nextReviewDate)}</p></div>
              <div><p className="text-xs text-slate-500">Reviewed By</p><p className="font-medium">{viewDoc.reviewedBy?.fullName || 'Pending'}</p></div>
            </div>

            {viewDoc.reviewNotes && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Review Notes:</strong> {viewDoc.reviewNotes}
              </div>
            )}

            {viewDoc.sections?.length > 0 && (
              <div className="space-y-2">
                <p className="label">SDS Key Sections Summary</p>
                {viewDoc.sections.map((s) => (
                  <div key={s.number} className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-semibold text-slate-800">Section {s.number}: {s.title}</p>
                    <p className="mt-0.5 text-xs text-slate-600">{s.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Upload / Edit SDS Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit SDS Document' : 'Upload New SDS Document'}
        subtitle="Authorized users can attach PDF files and update metadata"
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="sds-form" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Upload SDS'}
            </button>
          </>
        }
      >
        <form id="sds-form" onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Link to Existing Chemical (Optional)</label>
            <select className="input" value={form.chemicalId} onChange={(e) => handleSelectChemical(e.target.value)}>
              <option value="">— Select chemical to autofill —</option>
              {chemicals.map((c) => (
                <option key={c._id} value={c._id}>{c.name} ({c.casNumber})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">SDS Document Number *</label>
            <input required className="input font-mono" placeholder="SDS-HCL-009" value={form.documentNumber} onChange={(e) => setForm({ ...form, documentNumber: e.target.value })} />
          </div>
          <div>
            <label className="label">Version *</label>
            <input required className="input font-mono" value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Document Title *</label>
            <input required className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <label className="label">Chemical Name *</label>
            <input required className="input" value={form.chemicalName} onChange={(e) => setForm({ ...form, chemicalName: e.target.value })} />
          </div>
          <div>
            <label className="label">CAS Number *</label>
            <input required className="input font-mono" value={form.casNumber} onChange={(e) => setForm({ ...form, casNumber: e.target.value })} />
          </div>
          <div>
            <label className="label">Supplier</label>
            <input className="input" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
          </div>
          <div>
            <label className="label">Signal Word</label>
            <select className="input" value={form.signalWord} onChange={(e) => setForm({ ...form, signalWord: e.target.value })}>
              <option value="Danger">Danger</option>
              <option value="Warning">Warning</option>
              <option value="None">None</option>
            </select>
          </div>
          <div>
            <label className="label">Revision Date</label>
            <input type="date" className="input" value={form.revisionDate} onChange={(e) => setForm({ ...form, revisionDate: e.target.value })} />
          </div>
          <div>
            <label className="label">Next Review Date</label>
            <input type="date" className="input" value={form.nextReviewDate} onChange={(e) => setForm({ ...form, nextReviewDate: e.target.value })} />
          </div>
          {can('sds:review') && (
            <div>
              <label className="label">Review Status</label>
              <select className="input" value={form.reviewStatus} onChange={(e) => setForm({ ...form, reviewStatus: e.target.value })}>
                <option value="Approved">Approved</option>
                <option value="Needs Review">Needs Review</option>
                <option value="Expired">Expired</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          )}
          <div>
            <label className="label">External SDS URL (Optional)</label>
            <input type="url" className="input" placeholder="https://..." value={form.externalUrl} onChange={(e) => setForm({ ...form, externalUrl: e.target.value })} />
          </div>

          <div className="sm:col-span-2">
            <label className="label">Attach SDS PDF File (max 15 MB)</label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs font-medium text-slate-600 transition hover:border-brand-500 hover:bg-brand-50/40">
              <Upload className="h-4 w-4 text-brand-600" />
              <span>{pdfFile ? pdfFile.name : editing?.originalFileName ? `Replace: ${editing.originalFileName}` : 'Choose a PDF file to upload'}</span>
              <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => setPdfFile(e.target.files?.[0] || null)} />
            </label>
          </div>

          <div className="sm:col-span-2">
            <label className="label">Applicable Locations</label>
            <div className="flex flex-wrap gap-2">
              {locations.map((loc) => {
                const active = form.locationIds.includes(loc._id);
                return (
                  <button
                    key={loc._id}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        locationIds: active
                          ? prev.locationIds.filter((id) => id !== loc._id)
                          : [...prev.locationIds, loc._id],
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      active ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {loc.code} — {loc.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="label">GHS Pictograms</label>
            <div className="flex flex-wrap gap-1.5">
              {GHS_LIST.map((g) => {
                const active = form.ghsPictograms.includes(g.code);
                return (
                  <button
                    key={g.code}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        ghsPictograms: active ? prev.ghsPictograms.filter((c) => c !== g.code) : [...prev.ghsPictograms, g.code],
                      }))
                    }
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                      active ? 'border-rose-400 bg-rose-50 text-rose-800' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {g.code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="label">Review Notes</label>
            <textarea rows={2} className="input" value={form.reviewNotes} onChange={(e) => setForm({ ...form, reviewNotes: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Review Decision Modal */}
      <Modal
        open={Boolean(reviewDoc)}
        onClose={() => setReviewDoc(null)}
        title={`Review SDS: ${reviewDoc?.documentNumber || ''}`}
        subtitle={reviewDoc?.title}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setReviewDoc(null)} className="btn-secondary">Cancel</button>
            <button type="submit" form="sds-review-form" className="btn-primary">Save Decision</button>
          </>
        }
      >
        <form id="sds-review-form" onSubmit={handleReviewSubmit} className="space-y-4">
          <div>
            <label className="label">Review Decision</label>
            <select className="input" value={reviewForm.reviewStatus} onChange={(e) => setReviewForm({ ...reviewForm, reviewStatus: e.target.value })}>
              <option value="Approved">Approved</option>
              <option value="Needs Review">Needs Review</option>
              <option value="Expired">Expired</option>
              <option value="Draft">Draft</option>
            </select>
          </div>
          <div>
            <label className="label">Next Review Date</label>
            <input type="date" className="input" value={reviewForm.nextReviewDate} onChange={(e) => setReviewForm({ ...reviewForm, nextReviewDate: e.target.value })} />
          </div>
          <div>
            <label className="label">Reviewer Notes</label>
            <textarea rows={3} className="input" value={reviewForm.reviewNotes} onChange={(e) => setReviewForm({ ...reviewForm, reviewNotes: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
