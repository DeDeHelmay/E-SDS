import React from 'react';

const ACCENTS = {
  teal: 'bg-brand-50 text-brand-700 ring-brand-200/60',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200/60',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200/60',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200/60',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200/60',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200/60',
};

export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'teal', onClick, footer }) {
  const clickable = typeof onClick === 'function';
  return (
    <div
      onClick={onClick}
      className={`card p-5 transition ${clickable ? 'cursor-pointer hover:border-brand-300 hover:shadow-md' : ''}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${ACCENTS[accent] || ACCENTS.teal}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {footer && <div className="mt-4 pt-3 border-t border-slate-100">{footer}</div>}
    </div>
  );
}
