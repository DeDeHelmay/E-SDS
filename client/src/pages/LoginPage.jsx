import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Mail, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { extractErrorMessage } from '../utils/format.js';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@esds.local', pass: 'Admin@123' },
  { role: 'EHS Manager', email: 'ehs@esds.local', pass: 'Ehs@12345' },
  { role: 'Lab Officer', email: 'officer@esds.local', pass: 'Officer@123' },
  { role: 'Viewer', email: 'viewer@esds.local', pass: 'Viewer@123' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@esds.local');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-900">
      {/* Left branding panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-brand-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 shadow-lg shadow-brand-900/50">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">E-SDS Platform</h1>
            <p className="text-xs text-brand-200/80">Electronic Safety Datasheet & EHS Suite</p>
          </div>
        </div>

        <div className="max-w-lg space-y-6">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Centralized chemical safety, SDS compliance, and industrial hygiene.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Manage chemical inventories across every site, automate SDS reviews, generate scannable QR container
            labels, assess risks with a 5×5 matrix, monitor indoor air quality, track PPE readiness, and maintain a
            complete audit trail.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-slate-200">
            {[
              'Multi-site operational dashboard',
              'Real PDF SDS library & review queue',
              'Instant QR code container lookup',
              'Sensor, PID, Lab & personal sampling',
              'PPE stock & safety evaluation',
              'Role-based access & full audit logs',
            ].map((feat) => (
              <div key={feat} className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 ring-1 ring-white/10">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
                <span>{feat}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-400">E-SDS Management System • MERN Stack</p>
      </div>

      {/* Right login card */}
      <div className="flex flex-1 flex-col items-center justify-center bg-[#f4f6f9] p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">E-SDS Platform</p>
              <p className="text-xs text-slate-500">Electronic Safety Datasheet</p>
            </div>
          </div>

          <div className="card p-7">
            <h2 className="text-xl font-bold text-slate-900">Sign in to your workspace</h2>
            <p className="mt-1 text-sm text-slate-500">Access chemical safety data, SDS library, and EHS tools.</p>

            {error && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="label">Work Email</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="input pl-9"
                  />
                </div>
              </div>
              <div>
                <label className="label">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input pl-9"
                  />
                </div>
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting ? 'Signing in…' : 'Sign In'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          </div>

          <div className="card p-4">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Demo Accounts (click to autofill)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  onClick={() => {
                    setEmail(acct.email);
                    setPassword(acct.pass);
                    setError('');
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-brand-400 hover:bg-brand-50"
                >
                  <p className="text-xs font-semibold text-slate-800">{acct.role}</p>
                  <p className="truncate font-mono text-[10px] text-slate-500">{acct.email}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
