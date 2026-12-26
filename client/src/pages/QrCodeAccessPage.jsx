import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { Search, Printer, Download, RefreshCw, ExternalLink, Copy, Check } from 'lucide-react';
import api, { IS_MOCK_MODE } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Badge from '../components/Badge.jsx';
import GhsPictograms from '../components/GhsPictograms.jsx';
import { useToast } from '../components/Toast.jsx';
import { extractErrorMessage } from '../utils/format.js';

const buildQrUrl = (token) =>
  IS_MOCK_MODE
    ? `${window.location.origin}${window.location.pathname}#/qr/${token}`
    : `${window.location.origin}/qr/${token}`;

export default function QrCodeAccessPage() {
  const { can, locations, selectedLocationId } = useAuth();
  const toast = useToast();

  const [chemicals, setChemicals] = useState([]);
  const [qrMap, setQrMap] = useState({});
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState(selectedLocationId);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    setLocationFilter(selectedLocationId);
  }, [selectedLocationId]);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/qr/chemicals', {
        params: { search, locationId: locationFilter },
      });
      const list = data.chemicals || [];
      setChemicals(list);

      const generated = {};
      await Promise.all(
        list.map(async (chem) => {
          const url = buildQrUrl(chem.qrCodeToken);
          generated[chem._id] = await QRCode.toDataURL(url, {
            width: 240,
            margin: 1,
            color: { dark: '#0f172a', light: '#ffffff' },
          });
        })
      );
      setQrMap(generated);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, locationFilter, toast]);

  useEffect(() => {
    const t = setTimeout(fetchList, 180);
    return () => clearTimeout(t);
  }, [fetchList]);

  const handleDownload = (chem) => {
    const src = qrMap[chem._id];
    if (!src) return;
    const link = document.createElement('a');
    link.href = src;
    link.download = `QR-${chem.casNumber}-${chem.qrCodeToken}.png`;
    link.click();
  };

  const handleCopy = async (chem) => {
    const url = buildQrUrl(chem.qrCodeToken);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(chem._id);
      toast.success('QR lookup link copied.');
      setTimeout(() => setCopiedId(''), 1800);
    } catch {
      toast.error('Could not copy link.');
    }
  };

  const handleRegenerate = async (chem) => {
    if (!window.confirm(`Regenerate QR code token for ${chem.name}? Old printed labels will stop resolving.`)) return;
    try {
      await api.post(`/qr/regenerate/${chem._id}`);
      toast.success('QR token regenerated.');
      fetchList();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="card p-4 no-print">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chemical, CAS, or QR token…"
                className="input pl-9"
              />
            </div>
            <select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} className="input sm:w-56">
              <option value="all">All Locations</option>
              {locations.map((loc) => (
                <option key={loc._id} value={loc._id}>{loc.code} — {loc.name}</option>
              ))}
            </select>
          </div>
          <button type="button" onClick={() => window.print()} className="btn-primary shrink-0">
            <Printer className="h-4 w-4" /> Print All Labels ({chemicals.length})
          </button>
        </div>
        <p className="mt-2.5 text-xs text-slate-500">
          Every chemical in the system has a unique QR code pointing to its mobile-friendly safety card with GHS hazards, PPE, and linked SDS.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="card h-64 animate-pulse bg-slate-200/60" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {chemicals.map((chem) => (
            <div key={chem._id} className="card print-card flex flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{chem.name}</p>
                    <p className="font-mono text-xs text-slate-500">CAS {chem.casNumber}</p>
                  </div>
                  <Badge value={chem.riskLevel} />
                </div>

                <div className="my-4 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
                  {qrMap[chem._id] ? (
                    <img src={qrMap[chem._id]} alt={`QR code for ${chem.name}`} className="h-36 w-36" />
                  ) : (
                    <div className="h-36 w-36 animate-pulse rounded bg-slate-100" />
                  )}
                  <p className="mt-2 font-mono text-[11px] font-semibold tracking-wider text-slate-700">
                    {chem.qrCodeToken}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600">
                    {chem.locationId?.code || '—'} • {chem.storageArea || 'General'}
                  </span>
                  <GhsPictograms codes={chem.ghsPictograms?.slice(0, 3)} size={20} />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-1 border-t border-slate-100 pt-3 no-print">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => handleDownload(chem)} title="Download PNG" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                    <Download className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => handleCopy(chem)} title="Copy lookup URL" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                    {copiedId === chem._id ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  </button>
                  {can('qr:manage') && (
                    <button type="button" onClick={() => handleRegenerate(chem)} title="Regenerate token" className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700">
                      <RefreshCw className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <Link to={`/qr/${chem.qrCodeToken}`} target="_blank" className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
                  Preview <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
