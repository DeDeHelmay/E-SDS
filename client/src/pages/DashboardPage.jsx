import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FlaskConical,
  FileText,
  FileWarning,
  ShieldAlert,
  Wind,
  HardHat,
  AlertTriangle,
  ArrowRight,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import StatCard from '../components/StatCard.jsx';
import Badge from '../components/Badge.jsx';
import GhsPictograms from '../components/GhsPictograms.jsx';
import { formatDate, formatDateTime, extractErrorMessage } from '../utils/format.js';

const RISK_COLORS = {
  Low: '#10b981',
  Medium: '#f59e0b',
  High: '#f97316',
  Critical: '#e11d48',
};

const SDS_COLORS = {
  Approved: '#10b981',
  'Needs Review': '#f59e0b',
  Expired: '#e11d48',
  Draft: '#94a3b8',
};

export default function DashboardPage() {
  const { selectedLocationId, setSelectedLocationId, locations } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get('/dashboard', { params: { locationId: selectedLocationId } })
      .then((res) => setData(res.data))
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [selectedLocationId]);

  const activeLocationLabel =
    selectedLocationId === 'all'
      ? 'All Locations Combined'
      : locations.find((l) => l._id === selectedLocationId)?.name || 'Selected Location';

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="card h-32 animate-pulse bg-slate-200/60" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card p-6 text-sm text-rose-700 border-rose-200 bg-rose-50">
        {error || 'Unable to load dashboard metrics.'}
      </div>
    );
  }

  const { kpis, secondaryStats, charts, reviewQueue, highRiskList, recentAudits } = data;

  return (
    <div className="space-y-6">
      {/* Scope Banner & Location Quick Toggle */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Operational Overview</p>
          <p className="text-sm text-slate-600">
            Showing live metrics for <span className="font-semibold text-slate-900">{activeLocationLabel}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedLocationId('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              selectedLocationId === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Locations
          </button>
          {locations.map((loc) => (
            <button
              key={loc._id}
              type="button"
              onClick={() => setSelectedLocationId(loc._id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                selectedLocationId === loc._id
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {loc.code}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Primary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Chemical Inventory"
          value={kpis.chemicalInventory.total}
          subtitle={`${kpis.chemicalInventory.available} available • ${kpis.chemicalInventory.lowStock} low • ${kpis.chemicalInventory.outOfStock} out`}
          icon={FlaskConical}
          accent="teal"
          onClick={() => navigate('/inventory')}
          footer={
            <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700">
              Open inventory <ArrowRight className="h-3.5 w-3.5" />
            </span>
          }
        />
        <StatCard
          title="SDS Library"
          value={kpis.sdsLibrary.total}
          subtitle={`${kpis.sdsLibrary.approved} approved • ${kpis.sdsLibrary.draft} draft`}
          icon={FileText}
          accent="blue"
          onClick={() => navigate('/sds')}
          footer={
            <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-700">
              Browse datasheets <ArrowRight className="h-3.5 w-3.5" />
            </span>
          }
        />
        <StatCard
          title="SDS Review Needed"
          value={kpis.sdsReview.pending}
          subtitle={`${kpis.sdsReview.needsReview} pending review • ${kpis.sdsReview.expired} expired`}
          icon={FileWarning}
          accent="amber"
          onClick={() => navigate('/sds?status=Needs%20Review')}
          footer={
            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
              Review queue <ArrowRight className="h-3.5 w-3.5" />
            </span>
          }
        />
        <StatCard
          title="High-Risk Chemicals"
          value={kpis.highRiskChemicals.total}
          subtitle={`High & Critical • ${kpis.highRiskChemicals.activeAssessments} risk assessments`}
          icon={ShieldAlert}
          accent="rose"
          onClick={() => navigate('/inventory?risk=High')}
          footer={
            <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
              Inspect hazards <ArrowRight className="h-3.5 w-3.5" />
            </span>
          }
        />
      </div>

      {/* Secondary Operations Strip */}
      <div className="grid gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => navigate('/industrial-hygiene')}
          className="card flex items-center justify-between p-4 text-left transition hover:border-brand-300"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Wind className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Air Quality Monitoring</p>
              <p className="text-sm font-semibold text-slate-900 tabular-nums">
                {secondaryStats.hygieneExceedances} Exceedance • {secondaryStats.hygieneWarnings} Warning
              </p>
            </div>
          </div>
          <Badge value={secondaryStats.hygieneExceedances > 0 ? 'Exceedance' : 'Normal'} />
        </button>

        <button
          type="button"
          onClick={() => navigate('/industrial-hygiene?tab=exposures')}
          className="card flex items-center justify-between p-4 text-left transition hover:border-brand-300"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Open Exposure Reports</p>
              <p className="text-sm font-semibold text-slate-900 tabular-nums">
                {secondaryStats.openExposures} pending review
              </p>
            </div>
          </div>
          <Badge value={secondaryStats.openExposures > 0 ? 'Open' : 'Closed'} />
        </button>

        <button
          type="button"
          onClick={() => navigate('/ppe')}
          className="card flex items-center justify-between p-4 text-left transition hover:border-brand-300"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <HardHat className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">PPE Readiness</p>
              <p className="text-sm font-semibold text-slate-900 tabular-nums">
                {secondaryStats.ppeLowStock} low stock • {secondaryStats.ppeActionRequired} action req.
              </p>
            </div>
          </div>
          <Badge value={secondaryStats.ppeActionRequired > 0 ? 'Action Required' : 'Compliant'} />
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Chemicals Stored by Location</h3>
              <p className="text-xs text-slate-500">Total chemicals vs high-risk count per facility</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.inventoryByLocation} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="total" name="Total Chemicals" fill="#0d9488" radius={[6, 6, 0, 0]} />
                <Bar dataKey="highRisk" name="High / Critical Risk" fill="#e11d48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">SDS Library Review Status</h3>
            <p className="text-xs text-slate-500">Current compliance breakdown</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.sdsStatus.filter((s) => s.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {charts.sdsStatus
                    .filter((s) => s.value > 0)
                    .map((entry) => (
                      <Cell key={entry.name} fill={SDS_COLORS[entry.name] || '#64748b'} />
                    ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Operational Panels */}
      <div className="grid gap-6 xl:grid-cols-3">
        {/* Risk Distribution & High-Risk Watchlist */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">High-Risk Watchlist</h3>
            <button type="button" onClick={() => navigate('/risk-assessment')} className="text-xs font-medium text-brand-700 hover:underline">
              View matrix
            </button>
          </div>
          <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-2">
            {charts.riskDistribution.map((r) => (
              <div key={r.level} className="text-center flex-1">
                <p className="text-lg font-bold tabular-nums" style={{ color: RISK_COLORS[r.level] }}>
                  {r.count}
                </p>
                <p className="text-[10px] font-semibold uppercase text-slate-500">{r.level}</p>
              </div>
            ))}
          </div>
          <ul className="divide-y divide-slate-100">
            {highRiskList.length === 0 ? (
              <li className="p-5 text-center text-xs text-slate-400">No high-risk chemicals in this location.</li>
            ) : (
              highRiskList.map((chem) => (
                <li key={chem._id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{chem.name}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {chem.casNumber} • {chem.locationId?.code || '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <GhsPictograms codes={chem.ghsPictograms?.slice(0, 2)} size={22} />
                    <Badge value={chem.riskLevel} />
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>

        {/* SDS Review Queue */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">SDS Files Needing Review</h3>
            <button type="button" onClick={() => navigate('/sds')} className="text-xs font-medium text-brand-700 hover:underline">
              Open library
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {reviewQueue.length === 0 ? (
              <li className="p-5 text-center text-xs text-slate-400">All SDS documents are up to date.</li>
            ) : (
              reviewQueue.map((doc) => (
                <li key={doc._id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{doc.chemicalName}</p>
                    <p className="text-[11px] text-slate-500">
                      <span className="font-mono">{doc.documentNumber}</span> • v{doc.version} • Due {formatDate(doc.nextReviewDate)}
                    </p>
                  </div>
                  <Badge value={doc.reviewStatus} />
                </li>
              ))
            )}
          </ul>
        </div>

        {/* Recent Audit Trail */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent System Activity</h3>
            <button type="button" onClick={() => navigate('/administration')} className="text-xs font-medium text-brand-700 hover:underline">
              Full log
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {recentAudits.length === 0 ? (
              <li className="p-5 text-center text-xs text-slate-400">No recent audit entries.</li>
            ) : (
              recentAudits.map((log) => (
                <li key={log._id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">{log.actorName}</span>
                    <Badge value={log.action} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{log.summary}</p>
                  <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                    <Clock className="h-3 w-3" /> {formatDateTime(log.createdAt)}
                  </p>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
