import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FilePlus2,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { COMPLAINT_CATEGORIES } from '../utils/workflow';
import { useAuth } from '../contexts/AuthContext';

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [trackingInput, setTrackingInput] = useState('');
  const [lookupError, setLookupError] = useState('');

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = trackingInput.trim().toUpperCase();
    if (!/^CC-[A-Z0-9-]{8,}$/.test(code)) {
      setLookupError('Enter a valid tracking ID starting with CC- (e.g. CC-7A2F-91C4-E08B).');
      return;
    }
    setLookupError('');
    navigate(`/track/${encodeURIComponent(code)}`);
  };

  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:grid lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3.5 py-1 text-xs font-semibold text-teal-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Transparent Municipal Issue Resolution</span>
            </div>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Report civic infrastructure issues. Track every municipal action.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              CivicConnect connects residents directly with city engineering, sanitation, water, and
              lighting departments—combining GPS map pinning, photographic evidence, and verified
              status timelines.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={user ? '/report' : '/register'}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-navy-950 shadow-sm transition hover:bg-teal-400"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                {user ? 'Report a Civic Issue' : 'Create Citizen Account'}
              </Link>
              <Link
                to={user ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                {user ? 'Open Citizen Dashboard' : 'Sign In to Portal'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-10 lg:col-span-5 lg:mt-0">
            <div className="rounded-2xl border border-white/15 bg-white p-6 text-slate-900 shadow-2xl">
              <h2 className="text-lg font-bold text-navy-900">Track a Complaint Publicly</h2>
              <p className="mt-1 text-xs text-slate-600">
                Enter your non-guessable CivicConnect tracking ID to view authorized status updates
                without exposing personal details.
              </p>

              <form onSubmit={handleTrackSubmit} className="mt-4 space-y-3" noValidate>
                <div>
                  <label
                    htmlFor="hero-tracking-code"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Tracking Identifier
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="hero-tracking-code"
                      type="text"
                      value={trackingInput}
                      onChange={(e) => setTrackingInput(e.target.value)}
                      placeholder="e.g. CC-7A2F-91C4-E08B"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
                    >
                      <Search className="h-4 w-4" aria-hidden="true" />
                      Track
                    </button>
                  </div>
                  {lookupError ? (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                      {lookupError}
                    </p>
                  ) : null}
                </div>
              </form>

              <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 text-center">
                <div>
                  <dt className="text-[11px] font-medium text-slate-500">Categories</dt>
                  <dd className="mt-0.5 text-lg font-bold text-navy-900">6</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-slate-500">Audit Trail</dt>
                  <dd className="mt-0.5 text-lg font-bold text-teal-700">100%</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-slate-500">Access Control</dt>
                  <dd className="mt-0.5 text-lg font-bold text-navy-900">RBAC</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Steps */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-navy-900">
            End-to-End Civic Resolution Workflow
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Every report enters an accountable, department-routed lifecycle with strict role-based
            permissions and timestamped history.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">1. Geo-Located Reporting</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Pin the exact location using GPS or interactive OpenStreetMap coordinates and attach
              verified photo evidence.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">
              2. Department Assignment
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Complaints automatically route to the responsible municipal department for officer
              review, prioritization, and field dispatch.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">
              3. Verified Resolution Evidence
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Officers upload post-repair photos and transition complaints through validated states
              while citizens receive instant notifications.
            </p>
          </div>
        </div>
      </section>

      {/* Supported Categories */}
      <section className="border-t border-slate-200 bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-navy-900">
            Supported Municipal Issue Categories
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {COMPLAINT_CATEGORIES.map((cat) => (
              <div
                key={cat.value}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">{cat.label}</h3>
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {cat.slaDays}d SLA
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600">{cat.description}</p>
                <p className="mt-3 text-xs font-medium text-navy-800">
                  Handled by: {cat.defaultDepartmentName}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
