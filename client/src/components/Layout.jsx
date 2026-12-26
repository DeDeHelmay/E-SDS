import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FlaskConical,
  FileText,
  QrCode,
  ShieldAlert,
  Wind,
  HardHat,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTvMode } from '../context/TvModeContext.jsx';
import TvModeButton from './TvModeButton.jsx';
import TvModeHud from './TvModeHud.jsx';
import { ROLE_LABELS } from '../utils/format.js';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, desc: 'Operational Overview' },
  { to: '/inventory', label: 'Chemical Inventory', icon: FlaskConical, desc: 'Search by Name or CAS' },
  { to: '/sds', label: 'SDS Management', icon: FileText, desc: 'Safety Datasheet Library' },
  { to: '/qr-codes', label: 'QR Code Access', icon: QrCode, desc: 'Labels & Instant Lookup' },
  { to: '/risk-assessment', label: 'Risk Assessment', icon: ShieldAlert, desc: '5×5 Chemical Risk Matrix' },
  { to: '/industrial-hygiene', label: 'Industrial Hygiene', icon: Wind, desc: 'Air Quality & Exposures' },
  { to: '/ppe', label: 'PPE Inventory', icon: HardHat, desc: 'Stock & Safety Evaluation' },
  { to: '/reports', label: 'Reports', icon: BarChart3, desc: 'Management Reporting Center' },
  { to: '/administration', label: 'Administration', icon: Settings, desc: 'Users, Orgs, Locations & Logs' },
];

export default function Layout() {
  const { user, logout, locations, selectedLocationId, setSelectedLocationId } = useAuth();
  const { isActive: tvModeActive } = useTvMode();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const currentNav =
    NAV_ITEMS.find((item) => (item.end ? location.pathname === '/' : location.pathname.startsWith(item.to))) ||
    NAV_ITEMS[0];

  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-[#f4f6f9]">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar (hidden during TV Mode for clean widescreen display) */}
      {!tvModeActive && (
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-200 transition-transform duration-200 lg:static lg:translate-x-0 no-print ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">E-SDS Platform</p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Chemical Safety EHS</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Navigation Menu (9)
          </p>
          <ul className="space-y-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-brand-600 text-white shadow-sm shadow-brand-900/40'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-slate-800 p-3">
          <div className="flex items-center gap-3 rounded-xl bg-slate-800/60 p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-700/80 text-xs font-bold text-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{user?.fullName}</p>
              <p className="truncate text-[11px] text-slate-400">{ROLE_LABELS[user?.role] || user?.role}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-700 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur lg:px-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            {!tvModeActive && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">{currentNav.label}</h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">{currentNav.desc}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <MapPin className="h-4 w-4 shrink-0 text-brand-600" />
              <select
                aria-label="Filter by location"
                value={selectedLocationId}
                onChange={(e) => setSelectedLocationId(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none sm:text-sm"
              >
                <option value="all">All Locations Combined</option>
                {locations.map((loc) => (
                  <option key={loc._id} value={loc._id}>
                    {loc.code} — {loc.name}
                  </option>
                ))}
              </select>
            </div>
            <TvModeButton />
          </div>
        </header>

        <main className={`flex-1 p-4 sm:p-6 ${tvModeActive ? 'pb-24' : ''}`}>
          <Outlet />
        </main>
      </div>
      <TvModeHud />
    </div>
  );
}
