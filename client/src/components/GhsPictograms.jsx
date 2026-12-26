import React from 'react';

const META = {
  GHS01: { label: 'Explosive', symbol: '✸' },
  GHS02: { label: 'Flammable', symbol: '🔥' },
  GHS03: { label: 'Oxidizer', symbol: '◉' },
  GHS04: { label: 'Compressed Gas', symbol: '⬭' },
  GHS05: { label: 'Corrosive', symbol: '⚗' },
  GHS06: { label: 'Acute Toxic', symbol: '☠' },
  GHS07: { label: 'Irritant / Harmful', symbol: '!' },
  GHS08: { label: 'Health Hazard', symbol: '✚' },
  GHS09: { label: 'Environmental', symbol: '☘' },
};

function GhsGlyph({ code }) {
  switch (code) {
    case 'GHS02': // Flame
      return (
        <path
          d="M12 6c1.5 2.2 3.5 3.6 3.5 6.2a3.5 3.5 0 0 1-7 0c0-1.4.8-2.6 1.5-3.4.1 1 .7 1.7 1.4 2-.5-1.5-.2-3.4.6-4.8z"
          fill="#0f172a"
        />
      );
    case 'GHS03': // Flame over circle
      return (
        <>
          <circle cx="12" cy="14" r="2.6" fill="none" stroke="#0f172a" strokeWidth="1.4" />
          <path d="M12 6.8c1 1.4 2 2.4 2 3.7a2 2 0 0 1-4 0c0-1.3 1-2.3 2-3.7z" fill="#0f172a" />
        </>
      );
    case 'GHS04': // Gas cylinder
      return (
        <rect x="7" y="10.2" width="10" height="3.6" rx="1.8" transform="rotate(-30 12 12)" fill="#0f172a" />
      );
    case 'GHS05': // Corrosive bars
      return (
        <>
          <rect x="7" y="14.5" width="4.2" height="1.8" rx="0.4" fill="#0f172a" />
          <rect x="12.8" y="14.5" width="4.2" height="1.8" rx="0.4" fill="#0f172a" />
          <path d="M9 8.5l2.5 2.5M15 8.5l-2.5 2.5" stroke="#0f172a" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="9.2" cy="12.8" r="0.9" fill="#0f172a" />
          <circle cx="14.8" cy="12.8" r="0.9" fill="#0f172a" />
        </>
      );
    case 'GHS06': // Skull / acute toxic
      return (
        <>
          <circle cx="12" cy="10.5" r="2.7" fill="#0f172a" />
          <circle cx="11" cy="10.2" r="0.55" fill="#fff" />
          <circle cx="13" cy="10.2" r="0.55" fill="#fff" />
          <path d="M8.5 16l7-2.2M8.5 13.8l7 2.2" stroke="#0f172a" strokeWidth="1.3" strokeLinecap="round" />
        </>
      );
    case 'GHS07': // Exclamation mark
      return (
        <>
          <path d="M12 7.5v5.5" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="12" cy="15.8" r="1.35" fill="#0f172a" />
        </>
      );
    case 'GHS08': // Health hazard silhouette
      return (
        <>
          <circle cx="12" cy="8.7" r="1.7" fill="#0f172a" />
          <path d="M8.5 16.5c.3-3.1 1.7-4.7 3.5-4.7s3.2 1.6 3.5 4.7z" fill="#0f172a" />
          <path d="M12 12l.7 1.3 1.4.2-1 1 .2 1.4-1.3-.7-1.3.7.2-1.4-1-1 1.4-.2z" fill="#fff" />
        </>
      );
    case 'GHS09': // Environmental
      return (
        <>
          <path d="M8.5 15.5h7" stroke="#0f172a" strokeWidth="1.2" />
          <path d="M10.5 15.5V10.5M10.5 12l-1.5-1.5M10.5 11.5l1.6-1.4" stroke="#0f172a" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M13 13.7c.9-.8 2.2-.8 3 0-.8.8-2.1.8-3 0z" fill="#0f172a" />
        </>
      );
    default: // GHS01 burst
      return (
        <path
          d="M12 6.8l1.2 3.1 3.3-.8-1.9 2.7 2.4 2.3-3.2.2-.3 3.2-2.2-2.4-2.8 1.6.9-3.1-2.8-1.8 3.2-.7z"
          fill="#0f172a"
        />
      );
  }
}

export function GhsDiamond({ code, size = 32 }) {
  const info = META[code] || { label: code };
  return (
    <span className="inline-flex items-center" title={`${code} — ${info.label}`}>
      <svg width={size} height={size} viewBox="0 0 24 24" aria-label={info.label}>
        <polygon points="12,1.5 22.5,12 12,22.5 1.5,12" fill="#ffffff" stroke="#dc2626" strokeWidth="2.1" />
        <GhsGlyph code={code} />
      </svg>
    </span>
  );
}

export default function GhsPictograms({ codes = [], size = 28, showLabels = false }) {
  if (!codes || codes.length === 0) {
    return <span className="text-xs text-slate-400">None</span>;
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {codes.map((code) => (
        <div key={code} className={showLabels ? 'inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5' : ''}>
          <GhsDiamond code={code} size={size} />
          {showLabels && <span className="text-[11px] font-medium text-slate-600">{META[code]?.label || code}</span>}
        </div>
      ))}
    </div>
  );
}
