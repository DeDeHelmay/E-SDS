import React, { useEffect, useState, useCallback } from 'react';
import { FileBarChart, Download, Printer, RefreshCw } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDateTime, extractErrorMessage } from '../utils/format.js';

export default function ReportsPage() {
  const { can, locations, selectedLocationId } = useAuth();
  const toast = useToast();

  const [catalog, setCatalog] = useState([]);
  const [activeType, setActiveType] = useState('chemical-inventory');
  const [locationFilter, setLocationFilter] = useState(selectedLocationId);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLocationFilter(selectedLocationId);
  }, [selectedLocationId]);

  useEffect(() => {
    api.get('/reports/catalog')
      .then(({ data }) => setCatalog(data.reports || []))
      .catch((err) => toast.error(extractErrorMessage(err)));
  }, [toast]);

  const loadReport = useCallback(async () => {
    if (!activeType) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/reports/${activeType}`, {
        params: { locationId: locationFilter, format: 'json' },
      });
      setReport(data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeType, locationFilter, toast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = async () => {
    try {
      const response = await api.get(`/reports/${activeType}`, {
        params: { locationId: locationFilter, format: 'csv' },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `esds-${activeType}-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      window.URL.revokeObjectURL(url);
      toast.success('CSV report downloaded.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      {/* Report Catalog Grid */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 no-print">
        {catalog.map((item) => {
          const active = activeType === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveType(item.id)}
              className={`card p-4 text-left transition ${
                active
                  ? 'border-brand-500 ring-2 ring-brand-500/20 bg-brand-50/40'
                  : 'hover:border-slate-300 hover:shadow-md'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                  {item.category}
                </span>
                <FileBarChart className={`h-4 w-4 ${active ? 'text-brand-600' : 'text-slate-400'}`} />
              </div>
              <p className="mt-2.5 text-sm font-semibold text-slate-900">{item.title}</p>
              <p className="mt-1 text-xs text-slate-500 line-clamp-2">{item.description}</p>
            </button>
          );
        })}
      </div>

      {/* Report Preview Panel */}
      <div className="card overflow-hidden print-card">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{report?.title || 'Management Report'}</h2>
            <p className="text-xs text-slate-500">
              {report ? `Generated ${formatDateTime(report.generatedAt)} • ${report.total} record(s)` : 'Preparing preview…'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print">
            <select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} className="input w-48">
              <option value="all">All Locations</option>
              {locations.map((l) => <option key={l._id} value={l._id}>{l.code} — {l.name}</option>)}
            </select>
            <button type="button" onClick={loadReport} className="btn-secondary" title="Refresh preview">
              <RefreshCw className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => window.print()} className="btn-secondary">
              <Printer className="h-4 w-4" /> Print / PDF
            </button>
            {can('report:export') && (
              <button type="button" onClick={handleExportCsv} className="btn-primary">
                <Download className="h-4 w-4" /> Export CSV
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400">Generating report preview…</div>
          ) : !report || report.rows.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">No data available for this report and location filter.</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr>
                  {report.columns.map((col) => (
                    <th key={col.key} className="th">{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60">
                    {report.columns.map((col) => (
                      <td key={col.key} className="td text-xs">{row[col.key] ?? '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
