import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Shield,
  UserCircle2,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function CitizenLayout() {
  const { user, logout, isDemoSession } = useAuth();
  const isOnline = useOnlineStatus();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-navy-900 text-white'
        : 'text-slate-700 hover:bg-slate-100 hover:text-navy-900'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <a href="#main-content" className="sr-only sr-only-focusable">
        Skip to main content
      </a>

      {isDemoSession ? (
        <div
          role="note"
          className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-900"
        >
          DEMO MODE — Simulated Local Data Only. Configure Firebase keys in <code>.env</code> for
          live backend persistence.
        </div>
      ) : null}

      {!isOnline ? (
        <div
          role="alert"
          className="flex items-center justify-center gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-900"
        >
          <WifiOff className="h-4 w-4" aria-hidden="true" />
          <span>You are currently offline. Changes may be queued or unavailable until reconnected.</span>
        </div>
      ) : null}

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-white shadow-xs">
              <Building2 className="h-5 w-5 text-teal-400" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-base font-bold tracking-tight text-navy-900">
                CivicConnect
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Municipal Service Portal
              </span>
            </div>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            <NavLink to="/track" className={navLinkClass}>
              <Search className="h-4 w-4" aria-hidden="true" />
              Track Status
            </NavLink>
            {user ? (
              <>
                <NavLink to="/dashboard" className={navLinkClass}>
                  <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                  Dashboard
                </NavLink>
                <NavLink to="/report" className={navLinkClass}>
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  Report Issue
                </NavLink>
                <NavLink to="/complaints" className={navLinkClass}>
                  <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  History
                </NavLink>
                <NavLink to="/notifications" className={navLinkClass}>
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  Notifications
                </NavLink>
                <NavLink to="/profile" className={navLinkClass}>
                  <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                  Profile
                </NavLink>
                {user.role === 'officer' || user.role === 'admin' ? (
                  <NavLink
                    to="/authority"
                    className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-teal-600/30 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-100"
                  >
                    <Shield className="h-4 w-4 text-teal-700" aria-hidden="true" />
                    Authority Portal
                  </NavLink>
                ) : null}
              </>
            ) : null}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-900">{user.name}</p>
                  <p className="text-[11px] capitalize text-slate-500">{user.role}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-navy-800"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex items-center rounded-lg border border-slate-200 p-2 text-slate-700 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              <NavLink to="/track" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                <Search className="h-4 w-4" aria-hidden="true" />
                Track Status
              </NavLink>
              {user ? (
                <>
                  <NavLink
                    to="/dashboard"
                    className={navLinkClass}
                    onClick={() => setMobileOpen(false)}
                  >
                    <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                    Dashboard
                  </NavLink>
                  <NavLink
                    to="/report"
                    className={navLinkClass}
                    onClick={() => setMobileOpen(false)}
                  >
                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                    Report Issue
                  </NavLink>
                  <NavLink
                    to="/complaints"
                    className={navLinkClass}
                    onClick={() => setMobileOpen(false)}
                  >
                    <ClipboardList className="h-4 w-4" aria-hidden="true" />
                    History
                  </NavLink>
                  <NavLink
                    to="/notifications"
                    className={navLinkClass}
                    onClick={() => setMobileOpen(false)}
                  >
                    <Bell className="h-4 w-4" aria-hidden="true" />
                    Notifications
                  </NavLink>
                  <NavLink
                    to="/profile"
                    className={navLinkClass}
                    onClick={() => setMobileOpen(false)}
                  >
                    <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                    Profile
                  </NavLink>
                  {user.role === 'officer' || user.role === 'admin' ? (
                    <NavLink
                      to="/authority"
                      className={navLinkClass}
                      onClick={() => setMobileOpen(false)}
                    >
                      <Shield className="h-4 w-4" aria-hidden="true" />
                      Authority Portal
                    </NavLink>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      void handleLogout();
                    }}
                    className="mt-2 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sign out
                  </button>
                </>
              ) : (
                <div className="mt-2 flex gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-center text-sm font-semibold text-slate-700"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-lg bg-navy-900 px-3 py-2 text-center text-sm font-semibold text-white"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content" className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>&copy; {new Date().getFullYear()} CivicConnect Smart Municipal Services. WCAG 2.2 AA aligned.</p>
          <div className="flex items-center gap-4">
            <Link to="/track" className="hover:text-navy-900">
              Public Complaint Lookup
            </Link>
            <Link to="/login" className="hover:text-navy-900">
              Authority Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
