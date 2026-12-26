import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  QrCode,
  FileText,
  Filter,
  FlaskConical,
} from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Badge from '../components/Badge.jsx';
import Modal from '../components/Modal.jsx';
import GhsPictograms from '../components/GhsPictograms.jsx';
import { useToast } from '../components/Toast.jsx';
import { GHS_LIST, extractErrorMessage, parseCsvList } from '../utils/format.js';

const EMPTY_FORM = {
  name: '',
  casNumber: '',
  formula: '',
  internalCode: '',
  supplier: '',
  category: 'Industrial Chemical',
  physicalState: 'Liquid',
  locationId: '',
  storageArea: '',
  storageConditions: 'Cool, dry, well-ventilated area',
  quantity: 10,
  unit: 'L',
  minThreshold: 5,
  availabilityStatus: 'Available',
  hazardClass: 'Irritant',
  signalWord: 'Warning',
  riskLevel: 'Low',
  ghsPictograms: [],
  hazardStatements: '',
  requiredPpe: '',
  notes: '',
};

export default function ChemicalInventoryPage() {
  const { can, locations, selectedLocationId } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [chemicals, setChemicals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState(selectedLocationId);
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState(searchParams.get('risk') || 'all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detailChem, setDetailChem] = useState(null);

  useEffect(() => {
    setLocationFilter(selectedLocationId);
  }, [selectedLocationId]);

  const fetchChemicals = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/chemicals', {
        params: {
          search,
          locationId: locationFilter,
          availability: availabilityFilter,
          riskLevel: riskFilter,
        },
      });
      setChemicals(data.chemicals || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, locationFilter, availabilityFilter, riskFilter, toast]);

  useEffect(() => {
    const t = setTimeout(fetchChemicals, 180);
    return () => clearTimeout(t);
  }, [fetchChemicals]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, locationId: locations[0]?._id || '' });
    setFormOpen(true);
  };

  const openEdit = (chem) => {
    setEditing(chem);
    setForm({
      name: chem.name || '',
      casNumber: chem.casNumber || '',
      formula: chem.formula || '',
      internalCode: chem.internalCode || '',
      supplier: chem.supplier || '',
      category: chem.category || '',
      physicalState: chem.physicalState || 'Liquid',
      locationId: chem.locationId?._id || chem.locationId || '',
      storageArea: chem.storageArea || '',
      storageConditions: chem.storageConditions || '',
      quantity: chem.quantity ?? 0,
      unit: chem.unit || 'L',
      minThreshold: chem.minThreshold ?? 5,
      availabilityStatus: chem.availabilityStatus || 'Available',
      hazardClass: chem.hazardClass || '',
      signalWord: chem.signalWord || 'Warning',
      riskLevel: chem.riskLevel || 'Low',
      ghsPictograms: chem.ghsPictograms || [],
      hazardStatements: (chem.hazardStatements || []).join(', '),
      requiredPpe: (chem.requiredPpe || []).join(', '),
      notes: chem.notes || '',
    });
    setFormOpen(true);
  };

  const toggleGhs = (code) => {
    setForm((prev) => ({
      ...prev,
      ghsPictograms: prev.ghsPictograms.includes(code)
        ? prev.ghsPictograms.filter((c) => c !== code)
        : [...prev.ghsPictograms, code],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        quantity: Number(form.quantity),
        minThreshold: Number(form.minThreshold),
        hazardStatements: parseCsvList(form.hazardStatements),
        requiredPpe: parseCsvList(form.requiredPpe),
      };
      if (editing) {
        await api.put(`/chemicals/${editing._id}`, payload);
        toast.success(`Updated ${payload.name}`);
      } else {
        await api.post('/chemicals', payload);
        toast.success(`Added ${payload.name} to inventory`);
      }
      setFormOpen(false);
      fetchChemicals();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (chem) => {
    if (!window.confirm(`Delete ${chem.name} (CAS ${chem.casNumber}) from inventory?`)) return;
    try {
      await api.delete(`/chemicals/${chem._id}`);
      toast.success('Chemical deleted.');
      fetchChemicals();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chemical name or CAS..."
                className="input pl-9"
              />
            </div>

            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="input"
              aria-label="Filter location"
            >
              <option value="all">All Locations</option>
              {locations.map((loc) => (
                <option key={loc._id} value={loc._id}>
                  {loc.code} — {loc.name}
                </option>
              ))}
            </select>

            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              className="input"
              aria-label="Filter availability"
            >
              <option value="all">All Availability</option>
              <option value="available">Available (In / Low Stock)</option>
              <option value="unavailable">Not Available (Out / Quarantined)</option>
              <option value="Available">In Stock Only</option>
              <option value="Low Stock">Low Stock</option>
              <option value="Out of Stock">Out of Stock</option>
              <option value="Quarantined">Quarantined</option>
            </select>

            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="input"
              aria-label="Filter risk level"
            >
              <option value="all">All Risk Levels</option>
              <option value="Critical">Critical Risk</option>
              <option value="High">High Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="Low">Low Risk</option>
            </select>
          </div>

          {can('chemical:write') && (
            <button type="button" onClick={openCreate} className="btn-primary shrink-0">
              <Plus className="h-4 w-4" /> Add Chemical
            </button>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5" />
            Showing <strong className="text-slate-800">{chemicals.length}</strong> chemical record(s)
          </span>
          {(search || availabilityFilter !== 'all' || riskFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setAvailabilityFilter('all');
                setRiskFilter('all');
              }}
              className="font-medium text-brand-700 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">Chemical</th>
                <th className="th">CAS Number</th>
                <th className="th">Location</th>
                <th className="th">Stock Qty</th>
                <th className="th">Availability</th>
                <th className="th">GHS</th>
                <th className="th">Risk</th>
                <th className="th">SDS</th>
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="td text-center text-slate-400 py-10">
                    Loading chemical inventory…
                  </td>
                </tr>
              ) : chemicals.length === 0 ? (
                <tr>
                  <td colSpan={9} className="td text-center py-12">
                    <FlaskConical className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm font-medium text-slate-600">No chemicals match your filters.</p>
                  </td>
                </tr>
              ) : (
                chemicals.map((chem) => (
                  <tr key={chem._id} className="hover:bg-slate-50/70">
                    <td className="td">
                      <p className="font-semibold text-slate-900">{chem.name}</p>
                      <p className="text-xs text-slate-500">
                        {chem.formula || chem.category} {chem.supplier ? `• ${chem.supplier}` : ''}
                      </p>
                    </td>
                    <td className="td font-mono text-xs text-slate-700">{chem.casNumber}</td>
                    <td className="td">
                      <p className="text-xs font-semibold text-slate-800">{chem.locationId?.code || '—'}</p>
                      <p className="text-[11px] text-slate-500">{chem.storageArea || chem.locationId?.name}</p>
                    </td>
                    <td className="td tabular-nums font-medium">
                      {chem.quantity} <span className="text-xs text-slate-500">{chem.unit}</span>
                    </td>
                    <td className="td">
                      <Badge value={chem.availabilityStatus} />
                    </td>
                    <td className="td">
                      <GhsPictograms codes={chem.ghsPictograms} size={24} />
                    </td>
                    <td className="td">
                      <Badge value={chem.riskLevel} />
                    </td>
                    <td className="td">
                      {chem.sdsId ? (
                        <Badge value={chem.sdsId.reviewStatus} label={`v${chem.sdsId.version}`} />
                      ) : (
                        <span className="text-xs text-slate-400">Missing</span>
                      )}
                    </td>
                    <td className="td text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailChem(chem)}
                          title="View details"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <Link
                          to={`/qr/${chem.qrCodeToken}`}
                          target="_blank"
                          title="Open QR lookup card"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                        >
                          <QrCode className="h-4 w-4" />
                        </Link>
                        {can('chemical:write') && (
                          <button
                            type="button"
                            onClick={() => openEdit(chem)}
                            title="Edit chemical"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                        )}
                        {can('chemical:delete') && (
                          <button
                            type="button"
                            onClick={() => handleDelete(chem)}
                            title="Delete chemical"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                          >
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

      {/* Chemical Detail Modal */}
      <Modal
        open={Boolean(detailChem)}
        onClose={() => setDetailChem(null)}
        title={detailChem?.name || ''}
        subtitle={detailChem ? `CAS ${detailChem.casNumber} • Token ${detailChem.qrCodeToken}` : ''}
        size="lg"
        footer={
          <>
            {detailChem && (
              <Link to={`/qr/${detailChem.qrCodeToken}`} target="_blank" className="btn-secondary">
                <QrCode className="h-4 w-4" /> Open QR Card
              </Link>
            )}
            <button type="button" onClick={() => setDetailChem(null)} className="btn-primary">
              Close
            </button>
          </>
        }
      >
        {detailChem && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge value={detailChem.riskLevel} label={`${detailChem.riskLevel} Risk`} />
              <Badge value={detailChem.availabilityStatus} />
              <Badge value={detailChem.signalWord} label={`Signal: ${detailChem.signalWord}`} />
            </div>

            <div>
              <p className="label">GHS Hazard Pictograms</p>
              <GhsPictograms codes={detailChem.ghsPictograms} size={34} showLabels />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 rounded-xl bg-slate-50 p-4 border border-slate-200/70">
              <div><p className="text-xs text-slate-500">Formula / Category</p><p className="font-medium">{detailChem.formula || '—'} • {detailChem.category}</p></div>
              <div><p className="text-xs text-slate-500">Supplier / State</p><p className="font-medium">{detailChem.supplier || '—'} • {detailChem.physicalState}</p></div>
              <div><p className="text-xs text-slate-500">Location</p><p className="font-medium">{detailChem.locationId?.code} — {detailChem.locationId?.name}</p></div>
              <div><p className="text-xs text-slate-500">Storage Area</p><p className="font-medium">{detailChem.storageArea || '—'}</p></div>
              <div><p className="text-xs text-slate-500">Current Stock / Threshold</p><p className="font-medium tabular-nums">{detailChem.quantity} {detailChem.unit} (min {detailChem.minThreshold})</p></div>
              <div><p className="text-xs text-slate-500">Linked SDS</p><p className="font-medium flex items-center gap-1.5"><FileText className="h-3.5 w-3.5 text-brand-600" /> {detailChem.sdsId ? `${detailChem.sdsId.documentNumber} v${detailChem.sdsId.version}` : 'Not linked'}</p></div>
            </div>

            <div>
              <p className="label">Storage Conditions</p>
              <p className="text-slate-700">{detailChem.storageConditions || '—'}</p>
            </div>

            {detailChem.hazardStatements?.length > 0 && (
              <div>
                <p className="label">Hazard Statements</p>
                <ul className="list-disc pl-5 space-y-1 text-slate-700">
                  {detailChem.hazardStatements.map((s) => <li key={s}>{s}</li>)}
                </ul>
              </div>
            )}

            {detailChem.requiredPpe?.length > 0 && (
              <div>
                <p className="label">Required PPE</p>
                <div className="flex flex-wrap gap-1.5">
                  {detailChem.requiredPpe.map((p) => (
                    <span key={p} className="rounded-md bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800 ring-1 ring-brand-200">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Chemical Record' : 'Add New Chemical'}
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="chemical-form" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Chemical'}
            </button>
          </>
        }
      >
        <form id="chemical-form" onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="label">Chemical Name *</label>
            <input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label">CAS Number *</label>
            <input required className="input font-mono" placeholder="e.g. 67-64-1" value={form.casNumber} onChange={(e) => setForm({ ...form, casNumber: e.target.value })} />
          </div>
          <div>
            <label className="label">Formula</label>
            <input className="input" value={form.formula} onChange={(e) => setForm({ ...form, formula: e.target.value })} />
          </div>
          <div>
            <label className="label">Internal Code</label>
            <input className="input font-mono" value={form.internalCode} onChange={(e) => setForm({ ...form, internalCode: e.target.value })} />
          </div>
          <div>
            <label className="label">Supplier</label>
            <input className="input" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
          </div>
          <div>
            <label className="label">Location *</label>
            <select required className="input" value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })}>
              <option value="">Select location</option>
              {locations.map((loc) => (
                <option key={loc._id} value={loc._id}>{loc.code} — {loc.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Storage Area</label>
            <input className="input" placeholder="e.g. Acid Cabinet C-02" value={form.storageArea} onChange={(e) => setForm({ ...form, storageArea: e.target.value })} />
          </div>
          <div>
            <label className="label">Physical State</label>
            <select className="input" value={form.physicalState} onChange={(e) => setForm({ ...form, physicalState: e.target.value })}>
              {['Liquid', 'Solid', 'Gas', 'Aerosol', 'Powder', 'Gel'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Quantity</label>
            <input type="number" min="0" step="any" className="input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          </div>
          <div>
            <label className="label">Unit</label>
            <input className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
          </div>
          <div>
            <label className="label">Min Threshold</label>
            <input type="number" min="0" step="any" className="input" value={form.minThreshold} onChange={(e) => setForm({ ...form, minThreshold: e.target.value })} />
          </div>
          <div>
            <label className="label">Hazard Class</label>
            <input className="input" value={form.hazardClass} onChange={(e) => setForm({ ...form, hazardClass: e.target.value })} />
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
            <label className="label">Risk Level</label>
            <select className="input" value={form.riskLevel} onChange={(e) => setForm({ ...form, riskLevel: e.target.value })}>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
          <div>
            <label className="label">Status Override</label>
            <select className="input" value={form.availabilityStatus} onChange={(e) => setForm({ ...form, availabilityStatus: e.target.value })}>
              <option value="Available">Auto (from quantity)</option>
              <option value="Quarantined">Quarantined (Unavailable)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Storage Conditions</label>
            <input className="input" value={form.storageConditions} onChange={(e) => setForm({ ...form, storageConditions: e.target.value })} />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">GHS Pictograms</label>
            <div className="flex flex-wrap gap-2">
              {GHS_LIST.map((g) => {
                const active = form.ghsPictograms.includes(g.code);
                return (
                  <button
                    key={g.code}
                    type="button"
                    onClick={() => toggleGhs(g.code)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-rose-400 bg-rose-50 text-rose-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {g.code} · {g.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">Hazard Statements (comma-separated)</label>
            <input className="input" placeholder="H225 Highly flammable, H314 Causes severe skin burns" value={form.hazardStatements} onChange={(e) => setForm({ ...form, hazardStatements: e.target.value })} />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">Required PPE (comma-separated)</label>
            <input className="input" placeholder="Splash Goggles, Nitrile Gloves, Lab Coat" value={form.requiredPpe} onChange={(e) => setForm({ ...form, requiredPpe: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
