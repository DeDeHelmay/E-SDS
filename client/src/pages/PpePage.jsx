import React, { useEffect, useState, useCallback } from 'react';
import { Search, Plus, Edit2, Trash2, ClipboardCheck, HardHat, AlertTriangle } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Badge from '../components/Badge.jsx';
import Modal from '../components/Modal.jsx';
import StatCard from '../components/StatCard.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDate, extractErrorMessage, parseCsvList } from '../utils/format.js';

const CATEGORIES = [
  'Respiratory',
  'Eye & Face',
  'Hand Protection',
  'Body Protection',
  'Foot Protection',
  'Hearing',
  'Spill Response',
];

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'Hand Protection',
  standard: '',
  manufacturer: '',
  locationId: '',
  stockQty: 20,
  reorderLevel: 10,
  unit: 'pairs',
  condition: 'Good',
  expirationDate: '',
  linkedHazards: '',
  assignedChemicals: [],
  evaluationStatus: 'Compliant',
  evaluationNotes: '',
};

export default function PpePage() {
  const { can, locations, selectedLocationId } = useAuth();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({ total: 0, inStock: 0, lowStock: 0, outOfStock: 0, actionRequired: 0, compliant: 0 });
  const [chemicals, setChemicals] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [evalItem, setEvalItem] = useState(null);
  const [evalForm, setEvalForm] = useState({ condition: 'Good', evaluationStatus: 'Compliant', stockQty: 0, notes: '' });

  const fetchItems = useCallback(async () => {
    try {
      const { data } = await api.get('/ppe', {
        params: { search, locationId: selectedLocationId, category: categoryFilter },
      });
      setItems(data.items || []);
      setSummary(data.summary || { total: 0, inStock: 0, lowStock: 0, outOfStock: 0, actionRequired: 0, compliant: 0 });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }, [search, selectedLocationId, categoryFilter, toast]);

  useEffect(() => {
    const t = setTimeout(fetchItems, 180);
    return () => clearTimeout(t);
  }, [fetchItems]);

  useEffect(() => {
    api.get('/chemicals').then(({ data }) => setChemicals(data.chemicals || [])).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, locationId: selectedLocationId !== 'all' ? selectedLocationId : locations[0]?._id || '' });
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name || '',
      sku: item.sku || '',
      category: item.category || 'Hand Protection',
      standard: item.standard || '',
      manufacturer: item.manufacturer || '',
      locationId: item.locationId?._id || item.locationId || '',
      stockQty: item.stockQty ?? 0,
      reorderLevel: item.reorderLevel ?? 10,
      unit: item.unit || 'pcs',
      condition: item.condition || 'Good',
      expirationDate: item.expirationDate ? item.expirationDate.slice(0, 10) : '',
      linkedHazards: (item.linkedHazards || []).join(', '),
      assignedChemicals: (item.assignedChemicals || []).map((c) => c._id || c),
      evaluationStatus: item.evaluationStatus || 'Compliant',
      evaluationNotes: item.evaluationNotes || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        stockQty: Number(form.stockQty),
        reorderLevel: Number(form.reorderLevel),
        linkedHazards: parseCsvList(form.linkedHazards),
      };
      if (editing) {
        await api.put(`/ppe/${editing._id}`, payload);
        toast.success(`Updated ${itemLabel(payload)}`);
      } else {
        await api.post('/ppe', payload);
        toast.success('PPE item added.');
      }
      setFormOpen(false);
      fetchItems();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const itemLabel = (p) => p.sku || p.name;

  const handleEvaluate = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/ppe/${evalItem._id}/evaluate`, evalForm);
      toast.success(`Evaluated ${evalItem.name}`);
      setEvalItem(null);
      fetchItems();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete PPE item ${item.name} (${item.sku})?`)) return;
    try {
      await api.delete(`/ppe/${item._id}`);
      toast.success('PPE item deleted.');
      fetchItems();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total PPE Items" value={summary.total} subtitle="Across selected site(s)" icon={HardHat} accent="teal" />
        <StatCard title="Compliant" value={summary.compliant} subtitle="Passed latest inspection" icon={ClipboardCheck} accent="emerald" />
        <StatCard title="Low / Out of Stock" value={summary.lowStock + summary.outOfStock} subtitle={`${summary.lowStock} low • ${summary.outOfStock} out`} icon={AlertTriangle} accent="amber" />
        <StatCard title="Action Required" value={summary.actionRequired} subtitle="Needs restock or replacement" icon={AlertTriangle} accent="rose" />
      </div>

      <div className="card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search PPE name, SKU, or standard…" className="input pl-9" />
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input sm:w-48">
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>

        {can('ppe:write') && (
          <button type="button" onClick={openCreate} className="btn-primary shrink-0">
            <Plus className="h-4 w-4" /> Add PPE Item
          </button>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">PPE Item / SKU</th>
                <th className="th">Category & Standard</th>
                <th className="th">Location</th>
                <th className="th">Stock / Reorder</th>
                <th className="th">Condition</th>
                <th className="th">Evaluation</th>
                <th className="th">Last Evaluated</th>
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={8} className="td text-center py-10 text-slate-400">No PPE items found.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70">
                    <td className="td">
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">{item.sku} {item.manufacturer ? `• ${item.manufacturer}` : ''}</p>
                    </td>
                    <td className="td">
                      <p className="text-xs font-medium text-slate-800">{item.category}</p>
                      <p className="text-[11px] text-slate-500">{item.standard || '—'}</p>
                    </td>
                    <td className="td text-xs font-semibold text-slate-700">{item.locationId?.code || '—'}</td>
                    <td className="td">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold tabular-nums">{item.stockQty} / {item.reorderLevel} {item.unit}</span>
                        <Badge value={item.stockStatus} />
                      </div>
                    </td>
                    <td className="td"><Badge value={item.condition} /></td>
                    <td className="td"><Badge value={item.evaluationStatus} /></td>
                    <td className="td text-xs text-slate-500 whitespace-nowrap">
                      {formatDate(item.lastEvaluatedAt)}
                      {item.lastEvaluatedBy && <p className="text-[10px] text-slate-400">{item.lastEvaluatedBy}</p>}
                    </td>
                    <td className="td text-right">
                      <div className="inline-flex items-center gap-1">
                        {can('ppe:evaluate') && (
                          <button
                            type="button"
                            onClick={() => {
                              setEvalItem(item);
                              setEvalForm({
                                condition: item.condition,
                                evaluationStatus: item.evaluationStatus,
                                stockQty: item.stockQty,
                                notes: item.evaluationNotes || '',
                              });
                            }}
                            title="Evaluate PPE inventory"
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" /> Eval
                          </button>
                        )}
                        {can('ppe:write') && (
                          <button type="button" onClick={() => openEdit(item)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700">
                            <Edit2 className="h-4 w-4" />
                          </button>
                        )}
                        {can('ppe:delete') && (
                          <button type="button" onClick={() => handleDelete(item)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700">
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

      {/* Add/Edit PPE Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.sku}` : 'Add PPE Inventory Item'}
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="ppe-form" className="btn-primary">Save PPE Item</button>
          </>
        }
      >
        <form id="ppe-form" onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">PPE Name *</label>
            <input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label">SKU Code *</label>
            <input required className="input font-mono" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
          </div>
          <div>
            <label className="label">Category</label>
            <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Safety Standard</label>
            <input className="input" placeholder="e.g. EN 374, ANSI Z87.1" value={form.standard} onChange={(e) => setForm({ ...form, standard: e.target.value })} />
          </div>
          <div>
            <label className="label">Manufacturer</label>
            <input className="input" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} />
          </div>
          <div>
            <label className="label">Location *</label>
            <select required className="input" value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })}>
              <option value="">Select location</option>
              {locations.map((l) => <option key={l._id} value={l._id}>{l.code} — {l.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Expiration Date</label>
            <input type="date" className="input" value={form.expirationDate} onChange={(e) => setForm({ ...form, expirationDate: e.target.value })} />
          </div>
          <div>
            <label className="label">Stock Quantity</label>
            <input type="number" min="0" className="input" value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value })} />
          </div>
          <div>
            <label className="label">Reorder Level</label>
            <input type="number" min="0" className="input" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} />
          </div>
          <div>
            <label className="label">Unit</label>
            <input className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
          </div>
          <div>
            <label className="label">Condition</label>
            <select className="input" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
              {['Good', 'Fair', 'Needs Replacement', 'Out of Service'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Linked Hazards (comma-separated)</label>
            <input className="input" placeholder="Corrosive, Acid Vapor, Splash" value={form.linkedHazards} onChange={(e) => setForm({ ...form, linkedHazards: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Assigned Chemicals</label>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {chemicals.map((c) => {
                const active = form.assignedChemicals.includes(c._id);
                return (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        assignedChemicals: active
                          ? prev.assignedChemicals.filter((id) => id !== c._id)
                          : [...prev.assignedChemicals, c._id],
                      }))
                    }
                    className={`rounded-md px-2 py-1 text-[11px] font-medium border ${
                      active ? 'bg-brand-50 border-brand-500 text-brand-800' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>

      {/* Evaluate PPE Modal */}
      <Modal
        open={Boolean(evalItem)}
        onClose={() => setEvalItem(null)}
        title={`Evaluate PPE: ${evalItem?.name || ''}`}
        subtitle={evalItem ? `${evalItem.sku} • Reorder point: ${evalItem.reorderLevel} ${evalItem.unit}` : ''}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setEvalItem(null)} className="btn-secondary">Cancel</button>
            <button type="submit" form="ppe-eval-form" className="btn-primary">Record Evaluation</button>
          </>
        }
      >
        <form id="ppe-eval-form" onSubmit={handleEvaluate} className="space-y-4">
          <div>
            <label className="label">Verified Stock Count</label>
            <input type="number" min="0" className="input" value={evalForm.stockQty} onChange={(e) => setEvalForm({ ...evalForm, stockQty: e.target.value })} />
          </div>
          <div>
            <label className="label">Physical Condition</label>
            <select className="input" value={evalForm.condition} onChange={(e) => setEvalForm({ ...evalForm, condition: e.target.value })}>
              {['Good', 'Fair', 'Needs Replacement', 'Out of Service'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Evaluation Status</label>
            <select className="input" value={evalForm.evaluationStatus} onChange={(e) => setEvalForm({ ...evalForm, evaluationStatus: e.target.value })}>
              <option value="Compliant">Compliant</option>
              <option value="Needs Inspection">Needs Inspection</option>
              <option value="Action Required">Action Required</option>
            </select>
          </div>
          <div>
            <label className="label">Inspection Notes</label>
            <textarea rows={3} className="input" value={evalForm.notes} onChange={(e) => setEvalForm({ ...evalForm, notes: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
