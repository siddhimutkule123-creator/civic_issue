import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function AuthorityLayout() {
  const { user, logout, isDemoSession } = useAuth();
  const isOnline = useOnlineStatus();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-teal-600 text-white shadow-xs'
        : 'text-slate-200 hover:bg-navy-800 hover:text-white'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 lg:flex-row">
      <a href="#authority-main" className="sr-only sr-only-focusable">
        Skip to authority workspace
      </a>

      <aside
        aria-label="Authority navigation"
        className="flex w-full flex-col justify-between bg-navy-950 text-white lg:w-64 lg:shrink-0"
      >
        <div className="p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight">CivicConnect</p>
              <p className="text-[11px] font-medium text-teal-300">Authority Command</p>
            </div>
          </div>

          {user ? (
            <div className="mt-5 rounded-xl border border-navy-800 bg-navy-900/70 p-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-teal-400" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                  {user.role}
                </span>
              </div>
              <p className="mt-1 truncate text-sm font-semibold text-white">{user.name}</p>
              <p className="truncate text-xs text-slate-400">
                {user.departmentId ? `Dept: ${user.departmentId}` : 'All Departments'}
              </p>
            </div>
          ) : null}

          <nav className="mt-6 flex flex-row gap-1.5 overflow-x-auto lg:flex-col">
            <NavLink to="/authority" end className={navClass}>
              <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Overview</span>
            </NavLink>
            <NavLink to="/authority/complaints" className={navClass}>
              <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Complaints Queue</span>
            </NavLink>
            {user?.role === 'admin' ? (
              <NavLink to="/authority/admin" className={navClass}>
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Admin &amp; Officers</span>
              </NavLink>
            ) : null}
          </nav>
        </div>

        <div className="border-t border-navy-800 p-4 space-y-2">
          <NavLink
            to="/dashboard"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-navy-800 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Citizen Portal
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-300 hover:bg-navy-800 hover:text-rose-200"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        {isDemoSession ? (
          <div
            role="note"
            className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-900"
          >
            DEMO MODE — Simulated Municipal Workspace. Connect Firebase for production enforcement.
          </div>
        ) : null}

        {!isOnline ? (
          <div
            role="alert"
            className="flex items-center justify-center gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-900"
          >
            <WifiOff className="h-4 w-4" aria-hidden="true" />
            <span>Offline mode detected. Authority workflow updates require network access.</span>
          </div>
        ) : null}

        <main id="authority-main" className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
