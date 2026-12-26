import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

export const TV_MIN_INTERVAL = 3;
export const TV_MAX_INTERVAL = 3600;
export const TV_INTERVAL_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];

export function formatTvDuration(sec) {
  const s = Math.round(Number(sec) || 0);
  if (s >= 60 && s % 60 === 0) return `${s / 60} min`;
  if (s > 60) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${s}s`;
}

function clampInterval(seconds) {
  const num = Math.round(Number(seconds));
  if (!Number.isFinite(num) || num < TV_MIN_INTERVAL) return 15;
  return Math.min(TV_MAX_INTERVAL, num);
}

export const TV_MENU_ROUTES = [
  { to: '/', label: 'Dashboard' },
  { to: '/inventory', label: 'Chemical Inventory' },
  { to: '/sds', label: 'SDS Management' },
  { to: '/qr-codes', label: 'QR Code Access' },
  { to: '/risk-assessment', label: 'Risk Assessment' },
  { to: '/industrial-hygiene', label: 'Industrial Hygiene' },
  { to: '/ppe', label: 'PPE Inventory' },
  { to: '/reports', label: 'Reports' },
  { to: '/administration', label: 'Administration' },
];

const TvModeContext = createContext(null);

export function TvModeProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [isActive, setIsActive] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [autoFullscreen, setAutoFullscreen] = useState(true);

  const [intervalSeconds, setIntervalSecondsState] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('esds_tv_interval'));
      return Number.isFinite(saved) && saved >= TV_MIN_INTERVAL && saved <= TV_MAX_INTERVAL ? Math.round(saved) : 15;
    } catch {
      return 15;
    }
  });

  const [enabledPaths, setEnabledPaths] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('esds_tv_menus') || 'null');
      if (Array.isArray(saved) && saved.length > 0) {
        const valid = saved.filter((p) => TV_MENU_ROUTES.some((m) => m.to === p));
        if (valid.length > 0) return valid;
      }
    } catch {
      // ignore storage errors
    }
    return TV_MENU_ROUTES.map((m) => m.to);
  });

  const [remainingSeconds, setRemainingSeconds] = useState(intervalSeconds);

  const activeSequence = useMemo(() => {
    const seq = TV_MENU_ROUTES.filter((m) => enabledPaths.includes(m.to));
    return seq.length > 0 ? seq : TV_MENU_ROUTES;
  }, [enabledPaths]);

  const currentIndex = useMemo(() => {
    const idx = activeSequence.findIndex((m) =>
      m.to === '/' ? location.pathname === '/' : location.pathname.startsWith(m.to)
    );
    return idx >= 0 ? idx : 0;
  }, [activeSequence, location.pathname]);

  const nextMenu = useMemo(() => {
    return activeSequence[(currentIndex + 1) % activeSequence.length];
  }, [activeSequence, currentIndex]);

  const setIntervalSeconds = useCallback((seconds) => {
    const next = clampInterval(seconds);
    setIntervalSecondsState(next);
    setRemainingSeconds(next);
    try {
      localStorage.setItem('esds_tv_interval', String(next));
    } catch {
      // ignore
    }
  }, []);

  const toggleMenuPath = useCallback((path) => {
    setEnabledPaths((prev) => {
      const has = prev.includes(path);
      if (has && prev.length <= 2) return prev; // Keep at least 2 menus enabled
      const updated = has ? prev.filter((p) => p !== path) : [...prev, path];
      try {
        localStorage.setItem('esds_tv_menus', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  }, []);

  const goToIndex = useCallback(
    (index) => {
      const target = activeSequence[(index + activeSequence.length) % activeSequence.length];
      if (target) {
        navigate(target.to);
        setRemainingSeconds(intervalSeconds);
      }
    },
    [activeSequence, intervalSeconds, navigate]
  );

  const nextSlide = useCallback(() => goToIndex(currentIndex + 1), [currentIndex, goToIndex]);
  const prevSlide = useCallback(() => goToIndex(currentIndex - 1), [currentIndex, goToIndex]);

  const startTvMode = useCallback(
    (options = {}) => {
      const desiredInterval = options.intervalSeconds ?? intervalSeconds;
      const desiredFullscreen = options.fullscreen ?? autoFullscreen;
      setIntervalSeconds(desiredInterval);
      setRemainingSeconds(desiredInterval);
      setIsPaused(false);
      setIsActive(true);

      if (desiredFullscreen && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    },
    [autoFullscreen, intervalSeconds, setIntervalSeconds]
  );

  const stopTvMode = useCallback(() => {
    setIsActive(false);
    setIsPaused(false);
    setRemainingSeconds(intervalSeconds);
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }, [intervalSeconds]);

  const togglePause = useCallback(() => {
    setIsPaused((p) => !p);
  }, []);

  // Countdown tick
  useEffect(() => {
    if (!isActive || isPaused) return undefined;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [isActive, isPaused]);

  // Advance to the next menu cleanly when countdown hits 0
  useEffect(() => {
    if (!isActive || isPaused || remainingSeconds > 0) return;

    const nextIdx = (currentIndex + 1) % activeSequence.length;
    const target = activeSequence[nextIdx];
    if (target) {
      navigate(target.to);
    }
    setRemainingSeconds(intervalSeconds);
  }, [isActive, isPaused, remainingSeconds, currentIndex, activeSequence, intervalSeconds, navigate]);

  // Allow Escape to exit and Space to pause/resume
  useEffect(() => {
    if (!isActive) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        stopTvMode();
      } else if (e.key === ' ' && e.target === document.body) {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, stopTvMode, togglePause]);

  // Stop TV Mode cleanly if user logs out / lands on /login
  useEffect(() => {
    if (isActive && location.pathname.startsWith('/login')) {
      stopTvMode();
    }
  }, [isActive, location.pathname, stopTvMode]);

  const value = {
    isActive,
    isPaused,
    intervalSeconds,
    remainingSeconds,
    autoFullscreen,
    setAutoFullscreen,
    enabledPaths,
    toggleMenuPath,
    activeSequence,
    currentIndex,
    currentMenu: activeSequence[currentIndex],
    nextMenu,
    setIntervalSeconds,
    startTvMode,
    stopTvMode,
    togglePause,
    nextSlide,
    prevSlide,
  };

  return <TvModeContext.Provider value={value}>{children}</TvModeContext.Provider>;
}

export function useTvMode() {
  const ctx = useContext(TvModeContext);
  if (!ctx) throw new Error('useTvMode must be used inside TvModeProvider');
  return ctx;
}
