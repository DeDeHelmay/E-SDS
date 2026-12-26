import React, { useState, useRef, useEffect } from 'react';
import { Tv, Play, ChevronDown, Clock, Maximize2 } from 'lucide-react';
import {
  useTvMode,
  TV_INTERVAL_OPTIONS,
  TV_MENU_ROUTES,
  TV_MIN_INTERVAL,
  TV_MAX_INTERVAL,
  formatTvDuration,
} from '../context/TvModeContext.jsx';

export default function TvModeButton() {
  const {
    isActive,
    intervalSeconds,
    setIntervalSeconds,
    autoFullscreen,
    setAutoFullscreen,
    enabledPaths,
    toggleMenuPath,
    startTvMode,
    stopTvMode,
  } = useTvMode();

  const [menuOpen, setMenuOpen] = useState(false);
  const [customSeconds, setCustomSeconds] = useState(String(intervalSeconds));
  const [customError, setCustomError] = useState('');
  const wrapperRef = useRef(null);

  useEffect(() => {
    setCustomSeconds(String(intervalSeconds));
    setCustomError('');
  }, [intervalSeconds]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const applyCustomInterval = () => {
    const parsed = Math.round(Number(customSeconds));
    if (!Number.isFinite(parsed) || parsed < TV_MIN_INTERVAL || parsed > TV_MAX_INTERVAL) {
      setCustomError(`Enter ${TV_MIN_INTERVAL}–${TV_MAX_INTERVAL} seconds.`);
      return;
    }
    setCustomError('');
    setIntervalSeconds(parsed);
  };

  return (
    <div ref={wrapperRef} className="relative no-print">
      <div className="inline-flex items-stretch overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => {
            if (isActive) {
              stopTvMode();
            } else {
              setMenuOpen(false);
              startTvMode();
            }
          }}
          className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold transition ${
            isActive
              ? 'bg-brand-600 text-white hover:bg-brand-700'
              : 'text-slate-700 hover:bg-slate-50 hover:text-brand-700'
          }`}
          title={isActive ? 'Exit TV Mode' : `Start TV Mode (switches every ${formatTvDuration(intervalSeconds)})`}
        >
          <Tv className="h-4 w-4" />
          <span>{isActive ? 'Exit TV Mode' : 'TV Mode'}</span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
              isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {formatTvDuration(intervalSeconds)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="TV Mode interval settings"
          className={`flex items-center border-l px-2 transition ${
            isActive
              ? 'border-brand-500 bg-brand-600 text-white hover:bg-brand-700'
              : 'border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800'
          }`}
        >
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {menuOpen && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl ring-1 ring-slate-900/5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <Tv className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">TV Mode Settings</p>
                <p className="text-[11px] text-slate-500">Auto-cycle menus for display screens</p>
              </div>
            </div>
          </div>

          {/* Interval Selector (5s increments up to 1 min) */}
          <div className="mt-3.5">
            <div className="mb-2 flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Clock className="h-3.5 w-3.5 text-brand-600" />
                Switch interval
              </label>
              <span className="font-mono text-xs font-bold text-brand-700">
                {formatTvDuration(intervalSeconds)}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {TV_INTERVAL_OPTIONS.map((sec) => {
                const selected = intervalSeconds === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setCustomError('');
                      setIntervalSeconds(sec);
                    }}
                    className={`rounded-lg border py-1.5 font-mono text-xs font-semibold transition ${
                      selected
                        ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-300 hover:bg-brand-50'
                    }`}
                  >
                    {formatTvDuration(sec)}
                  </button>
                );
              })}
            </div>

            {/* Custom Interval Input */}
            <div className="mt-2.5 pt-2.5 border-t border-slate-100">
              <label htmlFor="tv-custom-interval" className="mb-1 block text-[11px] font-medium text-slate-600">
                Custom interval (seconds)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="tv-custom-interval"
                  type="number"
                  min={TV_MIN_INTERVAL}
                  max={TV_MAX_INTERVAL}
                  step="1"
                  value={customSeconds}
                  onChange={(e) => {
                    setCustomSeconds(e.target.value);
                    if (customError) setCustomError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyCustomInterval();
                    }
                  }}
                  placeholder="e.g. 90"
                  className="input py-1.5 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={applyCustomInterval}
                  className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                >
                  Apply
                </button>
              </div>
              {customError && <p className="mt-1 text-[11px] text-rose-600">{customError}</p>}
            </div>
          </div>

          {/* Menus to cycle */}
          <div className="mt-4">
            <p className="mb-1.5 text-xs font-semibold text-slate-700">
              Menus to rotate ({enabledPaths.length}/{TV_MENU_ROUTES.length})
            </p>
            <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70 p-2 space-y-1">
              {TV_MENU_ROUTES.map((m) => {
                const checked = enabledPaths.includes(m.to);
                return (
                  <label key={m.to} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-slate-700 hover:bg-white">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMenuPath(m.to)}
                      className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                    <span className="truncate">{m.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Fullscreen Option */}
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={autoFullscreen}
              onChange={(e) => setAutoFullscreen(e.target.checked)}
              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <Maximize2 className="h-3.5 w-3.5 text-slate-400" />
            <span>Enter fullscreen automatically</span>
          </label>

          {/* Action Button */}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              if (isActive) {
                stopTvMode();
              } else {
                startTvMode();
              }
            }}
            className="btn-primary mt-4 w-full py-2 text-xs"
          >
            {isActive ? (
              'Stop TV Mode'
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Start TV Mode ({formatTvDuration(intervalSeconds)} / menu)
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

