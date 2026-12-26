import React from 'react';

const STYLES = {
  // Risk levels
  Low: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Medium: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  High: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  Critical: 'bg-rose-50 text-rose-700 ring-rose-600/20',

  // Chemical availability
  Available: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'In Stock': 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'Low Stock': 'bg-amber-50 text-amber-700 ring-amber-600/20',
  'Out of Stock': 'bg-rose-50 text-rose-700 ring-rose-600/20',
  Quarantined: 'bg-purple-50 text-purple-700 ring-purple-600/20',

  // SDS review statuses
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'Needs Review': 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Expired: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  Draft: 'bg-slate-100 text-slate-600 ring-slate-500/20',

  // Hygiene & exposure
  Normal: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Warning: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Exceedance: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  Minor: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  Moderate: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Serious: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  Open: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  'Under Investigation': 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Reviewed: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  Closed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',

  // PPE evaluation
  Compliant: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'Needs Inspection': 'bg-amber-50 text-amber-700 ring-amber-600/20',
  'Action Required': 'bg-rose-50 text-rose-700 ring-rose-600/20',
  Good: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Fair: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  'Needs Replacement': 'bg-orange-50 text-orange-700 ring-orange-600/20',
  'Out of Service': 'bg-rose-50 text-rose-700 ring-rose-600/20',

  // Roles & actions
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'Review Required': 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Archived: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  CREATE: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  UPDATE: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  DELETE: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  REVIEW: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  EVALUATE: 'bg-teal-50 text-teal-700 ring-teal-600/20',
  LOGIN: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  EXPORT: 'bg-purple-50 text-purple-700 ring-purple-600/20',
  REGENERATE: 'bg-amber-50 text-amber-700 ring-amber-600/20',

  // Signal words
  Danger: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  None: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export default function Badge({ value, label, className = '' }) {
  const tone = STYLES[value] || 'bg-slate-100 text-slate-700 ring-slate-500/20';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${tone} ${className}`}
    >
      {label || value}
    </span>
  );
}
