import React, { useEffect, useState, useCallback } from 'react';
import { Users, Building2, MapPin, History, Plus, Edit2, Trash2, Search, Shield } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Badge from '../components/Badge.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import { ROLE_LABELS, formatDateTime, extractErrorMessage } from '../utils/format.js';

export default function AdministrationPage() {
  const { can, refreshLocations } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState(can('admin:read') ? 'users' : 'organizations');
  const [users, setUsers] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [locs, setLocs] = useState([]);
  const [logs, setLogs] = useState([]);
  const [logAction, setLogAction] = useState('all');
  const [logEntity, setLogEntity] = useState('all');
  const [logSearch, setLogSearch] = useState('');

  // Modals
  const [userModal, setUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState({ fullName: '', email: '', password: '', role: 'viewer', jobTitle: '', department: '', organizationId: '', locationId: '', isActive: true });

  const [orgModal, setOrgModal] = useState(false);
  const [editingOrg, setEditingOrg] = useState(null);
  const [orgForm, setOrgForm] = useState({ name: '', code: '', industry: '', contactEmail: '', contactPhone: '', address: '', isActive: true });

  const [locModal, setLocModal] = useState(false);
  const [editingLoc, setEditingLoc] = useState(null);
  const [locForm, setLocForm] = useState({ organizationId: '', name: '', code: '', building: '', floor: '', zone: '', locationType: 'Laboratory', managerName: '', safetyContact: '', isActive: true });

  const loadAll = useCallback(async () => {
    try {
      const [oRes, lRes] = await Promise.all([api.get('/admin/organizations'), api.get('/admin/locations')]);
      setOrgs(oRes.data.organizations || []);
      setLocs(lRes.data.locations || []);
      if (can('admin:read')) {
        const uRes = await api.get('/admin/users');
        setUsers(uRes.data.users || []);
      }
      if (can('audit:read')) {
        const aRes = await api.get('/admin/audit-logs', {
          params: { action: logAction, entityType: logEntity, search: logSearch },
        });
        setLogs(aRes.data.logs || []);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }, [can, logAction, logEntity, logSearch, toast]);

  useEffect(() => {
    const t = setTimeout(loadAll, 150);
    return () => clearTimeout(t);
  }, [loadAll]);

  // User CRUD
  const saveUser = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...userForm };
      if (editingUser && !payload.password) delete payload.password;
      if (editingUser) {
        await api.put(`/admin/users/${editingUser._id}`, payload);
        toast.success('User updated.');
      } else {
        await api.post('/admin/users', payload);
        toast.success('User created.');
      }
      setUserModal(false);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const deleteUser = async (u) => {
    if (!window.confirm(`Delete user ${u.email}?`)) return;
    try {
      await api.delete(`/admin/users/${u._id}`);
      toast.success('User deleted.');
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  // Org CRUD
  const saveOrg = async (e) => {
    e.preventDefault();
    try {
      if (editingOrg) {
        await api.put(`/admin/organizations/${editingOrg._id}`, orgForm);
        toast.success('Organization updated.');
      } else {
        await api.post('/admin/organizations', orgForm);
        toast.success('Organization added.');
      }
      setOrgModal(false);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const deleteOrg = async (o) => {
    if (!window.confirm(`Delete organization ${o.name}?`)) return;
    try {
      await api.delete(`/admin/organizations/${o._id}`);
      toast.success('Organization deleted.');
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  // Location CRUD
  const saveLoc = async (e) => {
    e.preventDefault();
    try {
      if (editingLoc) {
        await api.put(`/admin/locations/${editingLoc._id}`, locForm);
        toast.success('Location updated.');
      } else {
        await api.post('/admin/locations', locForm);
        toast.success('Location added.');
      }
      setLocModal(false);
      await loadAll();
      await refreshLocations();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const deleteLoc = async (l) => {
    if (!window.confirm(`Delete location ${l.name} (${l.code})?`)) return;
    try {
      await api.delete(`/admin/locations/${l._id}`);
      toast.success('Location deleted.');
      await loadAll();
      await refreshLocations();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const tabs = [
    { id: 'users', label: 'Users & Access', icon: Users, show: can('admin:read') },
    { id: 'organizations', label: 'Organizations', icon: Building2, show: true },
    { id: 'locations', label: 'Locations', icon: MapPin, show: true },
    { id: 'audit', label: 'Audit Logs', icon: History, show: can('audit:read') },
  ].filter((t) => t.show);

  return (
    <div className="space-y-5">
      {!can('admin:write') && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 flex items-center gap-2">
          <Shield className="h-4 w-4 shrink-0" />
          Read-only view. Only System Administrators can create, edit, or delete users, organizations, and locations.
        </div>
      )}

      {/* Tabs */}
      <div className="card p-2 flex flex-wrap gap-1.5">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* USERS TAB */}
      {tab === 'users' && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">User Access Control</h3>
              <p className="text-xs text-slate-500">Manage roles: Admin, EHS Manager, Lab Officer, and Viewer</p>
            </div>
            {can('admin:write') && (
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setUserForm({ fullName: '', email: '', password: '', role: 'viewer', jobTitle: '', department: '', organizationId: orgs[0]?._id || '', locationId: locs[0]?._id || '', isActive: true });
                  setUserModal(true);
                }}
                className="btn-primary"
              >
                <Plus className="h-4 w-4" /> Add User
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="th">User</th>
                  <th className="th">Role</th>
                  <th className="th">Department</th>
                  <th className="th">Organization / Location</th>
                  <th className="th">Status</th>
                  <th className="th">Last Login</th>
                  <th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/70">
                    <td className="td">
                      <p className="font-semibold text-slate-900">{u.fullName}</p>
                      <p className="font-mono text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="td"><span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">{ROLE_LABELS[u.role] || u.role}</span></td>
                    <td className="td text-xs text-slate-600">{u.department || u.jobTitle || '—'}</td>
                    <td className="td text-xs text-slate-600">{u.organizationId?.code || '—'} / {u.locationId?.code || 'All'}</td>
                    <td className="td"><Badge value={u.isActive ? 'Active' : 'Archived'} label={u.isActive ? 'Active' : 'Disabled'} /></td>
                    <td className="td text-xs text-slate-500 whitespace-nowrap">{formatDateTime(u.lastLoginAt)}</td>
                    <td className="td text-right">
                      {can('admin:write') && (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(u);
                              setUserForm({
                                fullName: u.fullName,
                                email: u.email,
                                password: '',
                                role: u.role,
                                jobTitle: u.jobTitle || '',
                                department: u.department || '',
                                organizationId: u.organizationId?._id || '',
                                locationId: u.locationId?._id || '',
                                isActive: u.isActive,
                              });
                              setUserModal(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => deleteUser(u)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ORGANIZATIONS TAB */}
      {tab === 'organizations' && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Organizations</h3>
              <p className="text-xs text-slate-500">Top-level companies or divisions registered in E-SDS</p>
            </div>
            {can('admin:write') && (
              <button
                type="button"
                onClick={() => {
                  setEditingOrg(null);
                  setOrgForm({ name: '', code: '', industry: '', contactEmail: '', contactPhone: '', address: '', isActive: true });
                  setOrgModal(true);
                }}
                className="btn-primary"
              >
                <Plus className="h-4 w-4" /> Add Organization
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="th">Code</th>
                  <th className="th">Organization Name</th>
                  <th className="th">Industry</th>
                  <th className="th">Contact</th>
                  <th className="th">Status</th>
                  <th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {orgs.map((o) => (
                  <tr key={o._id} className="hover:bg-slate-50/70">
                    <td className="td font-mono text-xs font-bold text-brand-700">{o.code}</td>
                    <td className="td">
                      <p className="font-semibold text-slate-900">{o.name}</p>
                      <p className="text-xs text-slate-500">{o.address}</p>
                    </td>
                    <td className="td text-xs text-slate-600">{o.industry}</td>
                    <td className="td text-xs text-slate-600">{o.contactEmail || '—'}</td>
                    <td className="td"><Badge value={o.isActive ? 'Active' : 'Archived'} /></td>
                    <td className="td text-right">
                      {can('admin:write') && (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingOrg(o);
                              setOrgForm({ name: o.name, code: o.code, industry: o.industry || '', contactEmail: o.contactEmail || '', contactPhone: o.contactPhone || '', address: o.address || '', isActive: o.isActive });
                              setOrgModal(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => deleteOrg(o)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LOCATIONS TAB */}
      {tab === 'locations' && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Site Locations</h3>
              <p className="text-xs text-slate-500">Warehouses, laboratories, production lines, and storage zones</p>
            </div>
            {can('admin:write') && (
              <button
                type="button"
                onClick={() => {
                  setEditingLoc(null);
                  setLocForm({ organizationId: orgs[0]?._id || '', name: '', code: '', building: '', floor: '', zone: '', locationType: 'Laboratory', managerName: '', safetyContact: '', isActive: true });
                  setLocModal(true);
                }}
                className="btn-primary"
              >
                <Plus className="h-4 w-4" /> Add Location
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="th">Code</th>
                  <th className="th">Location</th>
                  <th className="th">Organization</th>
                  <th className="th">Type</th>
                  <th className="th">Building / Floor / Zone</th>
                  <th className="th">Manager</th>
                  <th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {locs.map((l) => (
                  <tr key={l._id} className="hover:bg-slate-50/70">
                    <td className="td font-mono text-xs font-bold text-brand-700">{l.code}</td>
                    <td className="td font-semibold text-slate-900">{l.name}</td>
                    <td className="td text-xs text-slate-600">{l.organizationId?.code || '—'}</td>
                    <td className="td"><span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{l.locationType}</span></td>
                    <td className="td text-xs text-slate-600">{[l.building, l.floor, l.zone].filter(Boolean).join(' • ') || '—'}</td>
                    <td className="td text-xs text-slate-600">{l.managerName || '—'} {l.safetyContact ? `(${l.safetyContact})` : ''}</td>
                    <td className="td text-right">
                      {can('admin:write') && (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLoc(l);
                              setLocForm({
                                organizationId: l.organizationId?._id || '',
                                name: l.name,
                                code: l.code,
                                building: l.building || '',
                                floor: l.floor || '',
                                zone: l.zone || '',
                                locationType: l.locationType || 'Laboratory',
                                managerName: l.managerName || '',
                                safetyContact: l.safetyContact || '',
                                isActive: l.isActive,
                              });
                              setLocModal(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => deleteLoc(l)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* AUDIT LOGS TAB */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="card p-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input type="text" value={logSearch} onChange={(e) => setLogSearch(e.target.value)} placeholder="Search user, record, or summary…" className="input pl-9" />
            </div>
            <select value={logAction} onChange={(e) => setLogAction(e.target.value)} className="input sm:w-44">
              <option value="all">All Actions</option>
              {['CREATE', 'UPDATE', 'DELETE', 'REVIEW', 'EVALUATE', 'LOGIN', 'EXPORT', 'REGENERATE'].map((a) => <option key={a}>{a}</option>)}
            </select>
            <select value={logEntity} onChange={(e) => setLogEntity(e.target.value)} className="input sm:w-48">
              <option value="all">All Entities</option>
              {['Chemical', 'SdsDocument', 'ChemicalQR', 'RiskAssessment', 'HygieneReading', 'ExposureReport', 'PpeItem', 'User', 'Organization', 'Location', 'Report'].map((e) => <option key={e}>{e}</option>)}
            </select>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="th">Timestamp</th>
                    <th className="th">Actor</th>
                    <th className="th">Action</th>
                    <th className="th">Entity</th>
                    <th className="th">Change Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr><td colSpan={5} className="td text-center py-10 text-slate-400">No audit log entries match your filter.</td></tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log._id} className="hover:bg-slate-50/70">
                        <td className="td font-mono text-[11px] text-slate-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                        <td className="td">
                          <p className="text-xs font-semibold text-slate-900">{log.actorName}</p>
                          <p className="text-[10px] text-slate-400">{ROLE_LABELS[log.actorRole] || log.actorRole}</p>
                        </td>
                        <td className="td"><Badge value={log.action} /></td>
                        <td className="td text-xs font-medium text-slate-700">{log.entityType}</td>
                        <td className="td text-xs text-slate-700">
                          <p>{log.summary}</p>
                          {log.changes && (
                            <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                              Fields: {Object.keys(log.changes).join(', ')}
                            </p>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* User Modal */}
      <Modal
        open={userModal}
        onClose={() => setUserModal(false)}
        title={editingUser ? 'Edit User Account' : 'Create User Account'}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setUserModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="user-form" className="btn-primary">Save User</button>
          </>
        }
      >
        <form id="user-form" onSubmit={saveUser} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Full Name *</label>
            <input required className="input" value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} />
          </div>
          <div>
            <label className="label">Email *</label>
            <input required type="email" className="input" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
          </div>
          <div>
            <label className="label">{editingUser ? 'New Password (optional)' : 'Password * (min 8)'}</label>
            <input required={!editingUser} minLength={8} type="password" className="input" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
          </div>
          <div>
            <label className="label">Role</label>
            <select className="input" value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
              <option value="admin">Admin</option>
              <option value="ehs_manager">EHS Manager</option>
              <option value="lab_officer">Lab Officer</option>
              <option value="viewer">Viewer</option>
            </select>
          </div>
          <div>
            <label className="label">Department</label>
            <input className="input" value={userForm.department} onChange={(e) => setUserForm({ ...userForm, department: e.target.value })} />
          </div>
          <div>
            <label className="label">Organization</label>
            <select className="input" value={userForm.organizationId} onChange={(e) => setUserForm({ ...userForm, organizationId: e.target.value })}>
              <option value="">— None —</option>
              {orgs.map((o) => <option key={o._id} value={o._id}>{o.code} — {o.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Primary Location</label>
            <select className="input" value={userForm.locationId} onChange={(e) => setUserForm({ ...userForm, locationId: e.target.value })}>
              <option value="">— All —</option>
              {locs.map((l) => <option key={l._id} value={l._id}>{l.code} — {l.name}</option>)}
            </select>
          </div>
          <label className="sm:col-span-2 flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={userForm.isActive} onChange={(e) => setUserForm({ ...userForm, isActive: e.target.checked })} />
            Account active
          </label>
        </form>
      </Modal>

      {/* Org Modal */}
      <Modal
        open={orgModal}
        onClose={() => setOrgModal(false)}
        title={editingOrg ? 'Edit Organization' : 'Add Organization'}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setOrgModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="org-form" className="btn-primary">Save Organization</button>
          </>
        }
      >
        <form id="org-form" onSubmit={saveOrg} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Organization Name *</label>
            <input required className="input" value={orgForm.name} onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Code *</label>
            <input required className="input font-mono uppercase" value={orgForm.code} onChange={(e) => setOrgForm({ ...orgForm, code: e.target.value })} />
          </div>
          <div>
            <label className="label">Industry</label>
            <input className="input" value={orgForm.industry} onChange={(e) => setOrgForm({ ...orgForm, industry: e.target.value })} />
          </div>
          <div>
            <label className="label">Contact Email</label>
            <input type="email" className="input" value={orgForm.contactEmail} onChange={(e) => setOrgForm({ ...orgForm, contactEmail: e.target.value })} />
          </div>
          <div>
            <label className="label">Contact Phone</label>
            <input className="input" value={orgForm.contactPhone} onChange={(e) => setOrgForm({ ...orgForm, contactPhone: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Address</label>
            <input className="input" value={orgForm.address} onChange={(e) => setOrgForm({ ...orgForm, address: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Location Modal */}
      <Modal
        open={locModal}
        onClose={() => setLocModal(false)}
        title={editingLoc ? 'Edit Location' : 'Add Site Location'}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setLocModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="loc-form" className="btn-primary">Save Location</button>
          </>
        }
      >
        <form id="loc-form" onSubmit={saveLoc} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Organization *</label>
            <select required className="input" value={locForm.organizationId} onChange={(e) => setLocForm({ ...locForm, organizationId: e.target.value })}>
              <option value="">Select organization</option>
              {orgs.map((o) => <option key={o._id} value={o._id}>{o.code} — {o.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Location Name *</label>
            <input required className="input" value={locForm.name} onChange={(e) => setLocForm({ ...locForm, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Code *</label>
            <input required className="input font-mono uppercase" placeholder="e.g. LAB-03" value={locForm.code} onChange={(e) => setLocForm({ ...locForm, code: e.target.value })} />
          </div>
          <div>
            <label className="label">Type</label>
            <select className="input" value={locForm.locationType} onChange={(e) => setLocForm({ ...locForm, locationType: e.target.value })}>
              {['Warehouse', 'Laboratory', 'Production', 'Storage Room', 'Utility', 'Office'].map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Building</label>
            <input className="input" value={locForm.building} onChange={(e) => setLocForm({ ...locForm, building: e.target.value })} />
          </div>
          <div>
            <label className="label">Floor</label>
            <input className="input" value={locForm.floor} onChange={(e) => setLocForm({ ...locForm, floor: e.target.value })} />
          </div>
          <div>
            <label className="label">Zone</label>
            <input className="input" value={locForm.zone} onChange={(e) => setLocForm({ ...locForm, zone: e.target.value })} />
          </div>
          <div>
            <label className="label">Manager Name</label>
            <input className="input" value={locForm.managerName} onChange={(e) => setLocForm({ ...locForm, managerName: e.target.value })} />
          </div>
          <div>
            <label className="label">Safety Contact</label>
            <input className="input" value={locForm.safetyContact} onChange={(e) => setLocForm({ ...locForm, safetyContact: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
