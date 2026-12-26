import React from 'react';

function cellColor(score) {
  if (score >= 16) return 'bg-rose-500 text-white border-rose-600';
  if (score >= 10) return 'bg-orange-400 text-white border-orange-500';
  if (score >= 5) return 'bg-amber-200 text-amber-950 border-amber-300';
  return 'bg-emerald-100 text-emerald-900 border-emerald-200';
}

const SEVERITY_LABELS = ['Catastrophic', 'Major', 'Moderate', 'Minor', 'Negligible'];
const LIKELIHOOD_LABELS = ['Rare', 'Unlikely', 'Possible', 'Likely', 'Almost Certain'];

export default function RiskMatrix({ matrix = [], activeFilter, onCellClick }) {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[440px]">
        <div className="grid grid-cols-[96px_repeat(5,1fr)] gap-1.5">
          <div className="flex items-end justify-end pb-1 pr-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Sev \ Lik
          </div>
          {LIKELIHOOD_LABELS.map((lbl, idx) => (
            <div key={lbl} className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              {idx + 1}. {lbl.split(' ')[0]}
            </div>
          ))}

          {SEVERITY_LABELS.map((sLabel, rIdx) => {
            const severity = 5 - rIdx;
            return (
              <React.Fragment key={sLabel}>
                <div className="flex flex-col items-end justify-center pr-2 text-right">
                  <span className="text-[11px] font-semibold text-slate-700">{severity}. {sLabel}</span>
                </div>
                {[1, 2, 3, 4, 5].map((likelihood) => {
                  const score = likelihood * severity;
                  const cell = matrix?.[rIdx]?.[likelihood - 1];
                  const count = cell?.count || 0;
                  const isSelected = activeFilter?.likelihood === likelihood && activeFilter?.severity === severity;
                  return (
                    <button
                      type="button"
                      key={`${severity}-${likelihood}`}
                      onClick={() => onCellClick?.(likelihood, severity, score)}
                      className={`relative flex h-12 flex-col items-center justify-center rounded-lg border text-xs font-semibold transition hover:scale-[1.03] ${cellColor(score)} ${isSelected ? 'ring-2 ring-slate-900 ring-offset-1' : ''}`}
                      title={`Likelihood ${likelihood} × Severity ${severity} = Score ${score} (${count} assessment${count === 1 ? '' : 's'})`}
                    >
                      <span className="tabular-nums opacity-85 text-[10px]">{score}</span>
                      {count > 0 && (
                        <span className="mt-0.5 rounded-full bg-slate-900/80 px-1.5 text-[10px] font-bold text-white tabular-nums">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-200 border border-emerald-300" /> Low (1–4)</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-200 border border-amber-300" /> Medium (5–9)</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-orange-400 border border-orange-500" /> High (10–15)</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-rose-500 border border-rose-600" /> Critical (16–25)</span>
        </div>
      </div>
    </div>
  );
}
