import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, Download, MapPin, AlertTriangle, ArrowLeft } from 'lucide-react';
import api from '../api/client.js';
import Badge from '../components/Badge.jsx';
import GhsPictograms from '../components/GhsPictograms.jsx';
import { formatDate } from '../utils/format.js';

export default function QrLookupPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/chemicals/by-qr/${token}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(err?.response?.data?.message || 'Chemical not found.'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6f9] p-6">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent" />
      </div>
    );
  }

  if (error || !data?.chemical) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6f9] p-6">
        <div className="card max-w-md w-full p-8 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">QR Code Not Found</h1>
          <p className="mt-1 text-sm text-slate-500">{error}</p>
          <Link to="/" className="btn-primary mt-5">Open E-SDS Portal</Link>
        </div>
      </div>
    );
  }

  const { chemical, latestRisk } = data;
  const sds = chemical.sdsId;

  return (
    <div className="min-h-screen bg-[#f4f6f9] px-4 py-6">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-brand-700 font-bold text-sm">
            <ShieldCheck className="h-5 w-5" /> E-SDS Quick Safety Card
          </div>
          <Link to="/qr-codes" className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-3.5 w-3.5" /> Portal
          </Link>
        </div>

        <div className="card overflow-hidden">
          <div className={`px-6 py-4 text-white ${chemical.signalWord === 'Danger' ? 'bg-rose-600' : 'bg-amber-600'}`}>
            <p className="text-[11px] font-semibold uppercase tracking-widest opacity-90">
              {chemical.signalWord} • CAS {chemical.casNumber}
            </p>
            <h1 className="mt-1 text-2xl font-bold">{chemical.name}</h1>
            <p className="mt-1 font-mono text-xs opacity-90">{chemical.formula || chemical.hazardClass} • QR {chemical.qrCodeToken}</p>
          </div>

          <div className="p-6 space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge value={chemical.riskLevel} label={`${chemical.riskLevel} Risk`} />
              <Badge value={chemical.availabilityStatus} />
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                <MapPin className="h-3.5 w-3.5 text-brand-600" />
                {chemical.locationId?.code} — {chemical.storageArea || chemical.locationId?.name}
              </span>
            </div>

            <div>
              <p className="label">GHS Hazard Pictograms</p>
              <GhsPictograms codes={chemical.ghsPictograms} size={36} showLabels />
            </div>

            {chemical.hazardStatements?.length > 0 && (
              <div>
                <p className="label">Hazard Statements</p>
                <ul className="list-disc pl-5 space-y-1 text-slate-700">
                  {chemical.hazardStatements.map((h) => <li key={h}>{h}</li>)}
                </ul>
              </div>
            )}

            {chemical.requiredPpe?.length > 0 && (
              <div>
                <p className="label">Required PPE</p>
                <div className="flex flex-wrap gap-1.5">
                  {chemical.requiredPpe.map((p) => (
                    <span key={p} className="rounded-lg bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800 ring-1 ring-brand-200">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid gap-3 sm:grid-cols-2">
              <div><p className="text-xs text-slate-500">Storage Conditions</p><p className="font-medium text-slate-800">{chemical.storageConditions}</p></div>
              <div><p className="text-xs text-slate-500">Emergency Contact</p><p className="font-medium text-slate-800">{chemical.locationId?.safetyContact || 'EHS Desk'}</p></div>
            </div>

            {latestRisk && (
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase text-slate-700">Latest Risk Assessment ({latestRisk.assessmentCode})</p>
                  <Badge value={latestRisk.riskLevel} label={`Score ${latestRisk.riskScore}`} />
                </div>
                {latestRisk.existingControls?.length > 0 && (
                  <p className="mt-2 text-xs text-slate-600"><strong>Controls:</strong> {latestRisk.existingControls.join('; ')}</p>
                )}
              </div>
            )}

            {sds && (
              <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold text-brand-900">{sds.documentNumber} — v{sds.version}</p>
                  <p className="text-xs text-brand-800/80">
                    Status: {sds.reviewStatus} • Revised {formatDate(sds.revisionDate)}
                  </p>
                </div>
                {sds.fileName ? (
                  <a href={`/api/sds/${sds._id}/download`} className="btn-primary">
                    <Download className="h-4 w-4" /> Download SDS PDF
                  </a>
                ) : sds.externalUrl ? (
                  <a href={sds.externalUrl} target="_blank" rel="noreferrer" className="btn-primary">
                    Open Supplier SDS
                  </a>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
