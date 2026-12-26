import React from 'react';
import { Tv, Play, Pause, SkipBack, SkipForward, X } from 'lucide-react';
import { useTvMode, TV_INTERVAL_OPTIONS, formatTvDuration } from '../context/TvModeContext.jsx';

export default function TvModeHud() {
  const {
    isActive,
    isPaused,
    intervalSeconds,
    remainingSeconds,
    currentIndex,
    activeSequence,
    currentMenu,
    nextMenu,
    setIntervalSeconds,
    togglePause,
    nextSlide,
    prevSlide,
    stopTvMode,
  } = useTvMode();

  if (!isActive) return null;

  const progressPct = Math.min(100, Math.max(0, ((intervalSeconds - remainingSeconds) / intervalSeconds) * 100));

  return (
    <>
      {/* Top countdown progress bar */}
      <div className="fixed inset-x-0 top-0 z-50 h-1 bg-slate-200/60 no-print">
        <div
          className="h-full bg-brand-600 transition-all duration-1000 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Floating TV Mode control bar */}
      <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 max-w-[95vw] no-print">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/95 px-4 py-2.5 text-white shadow-2xl backdrop-blur">
          <div className="flex items-center gap-2 pr-2 border-r border-slate-700">
            <span className={`flex h-2 w-2 rounded-full ${isPaused ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'}`} />
            <Tv className="h-4 w-4 text-brand-400" />
            <span className="text-xs font-bold tracking-wide">TV MODE</span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {currentIndex + 1}/{activeSequence.length}
            </span>
          </div>

          <div className="hidden sm:block text-xs">
            <span className="text-slate-400">Now: </span>
            <span className="font-semibold text-white">{currentMenu?.label}</span>
            <span className="mx-2 text-slate-600">•</span>
            <span className="text-slate-400">Next: </span>
            <span className="font-medium text-brand-300">{nextMenu?.label}</span>
            <span className="ml-1.5 font-mono font-bold text-white tabular-nums">
              ({isPaused ? 'paused' : `${remainingSeconds}s`})
            </span>
          </div>

          <div className="flex items-center gap-1.5 pl-1 border-l border-slate-700">
            <select
              aria-label="TV mode interval"
              value={intervalSeconds}
              onChange={(e) => setIntervalSeconds(Number(e.target.value))}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 font-mono text-[11px] font-semibold text-slate-200 focus:border-brand-500 focus:outline-none"
            >
              {!TV_INTERVAL_OPTIONS.includes(intervalSeconds) && (
                <option value={intervalSeconds}>{formatTvDuration(intervalSeconds)} (custom)</option>
              )}
              {TV_INTERVAL_OPTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  {formatTvDuration(sec)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={prevSlide}
              title="Previous menu"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={togglePause}
              title={isPaused ? 'Resume cycling' : 'Pause cycling'}
              className="rounded-lg bg-brand-600 p-1.5 text-white hover:bg-brand-500"
            >
              {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={nextSlide}
              title="Next menu"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={stopTvMode}
              title="Exit TV Mode (Esc)"
              className="ml-1 inline-flex items-center gap-1 rounded-lg bg-rose-600/90 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-600"
            >
              <X className="h-3.5 w-3.5" /> Exit
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

