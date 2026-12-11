import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  MailWarning,
  RefreshCw,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { fetchCitizenComplaints } from '../services/complaintService';
import { fetchUserNotifications } from '../services/notificationService';
import type { Complaint, NotificationItem } from '../types/civic';
import { formatRelativeAge, getCategoryMeta } from '../utils/workflow';

export function CitizenDashboardPage() {
  const { user, emailVerified, firebaseReady, sendVerificationEmail, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    Promise.all([
      fetchCitizenComplaints({ citizenId: user.uid, pageSize: 10 }),
      fetchUserNotifications(user.uid),
    ])
      .then(([cmpResult, notifList]) => {
        if (!active) return;
        setComplaints(cmpResult.items);
        setNotifications(notifList);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load citizen dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const activeCount = complaints.filter(
    (c) => c.status !== 'Resolved' && c.status !== 'Rejected'
  ).length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleResendVerification = async () => {
    try {
      await sendVerificationEmail();
      showToast({
        type: 'success',
        title: 'Verification email sent',
        message: 'Check your inbox and click the verification link.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Unable to send email',
        message: err instanceof Error ? err.message : 'Try again shortly.',
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {firebaseReady && !emailVerified ? (
        <div
          role="status"
          className="mb-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <MailWarning className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-amber-950">Email verification pending</p>
              <p className="text-xs text-amber-800">
                Verify your email address to receive official municipal complaint updates.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResendVerification}
              className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
            >
              Resend Verification
            </button>
            <button
              type="button"
              onClick={() => void refreshSession()}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh Status
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Welcome, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Report municipal issues and follow real-time department progress.
          </p>
        </div>
        <Link
          to="/report"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-navy-800"
        >
          <FilePlus2 className="h-4 w-4 text-teal-400" aria-hidden="true" />
          Report New Issue
        </Link>
      </div>

      {/* KPIs */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Total Reports</span>
            <ClipboardList className="h-4 w-4 text-navy-800" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-900">{complaints.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Active / Open</span>
            <Clock className="h-4 w-4 text-sky-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-sky-700">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Resolved</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-700">{resolvedCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Unread Alerts</span>
            <Bell className="h-4 w-4 text-teal-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-teal-700">{unreadCount}</p>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          {error}
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy-900">Recent Complaints</h2>
            <Link
              to="/complaints"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              View all history
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-4">
            {loading ? (
              <LoadingSkeleton rows={3} />
            ) : complaints.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No complaints submitted yet"
                description="Spot a pothole, broken streetlight, or water leak? Submit your first geo-located report."
                action={
                  <Link
                    to="/report"
                    className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
                  >
                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                    Report Civic Issue
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {complaints.slice(0, 5).map((cmp) => (
                  <Link
                    key={cmp.id}
                    to={`/complaints/${cmp.id}`}
                    className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-teal-500/50 hover:shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-semibold text-teal-700">
                          {cmp.trackingCode}
                        </span>
                        <h3 className="mt-1 text-base font-bold text-slate-900">{cmp.title}</h3>
                      </div>
                      <StatusBadge status={cmp.status} />
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm text-slate-600">{cmp.description}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {getCategoryMeta(cmp.category).label}
                      </span>
                      <span>•</span>
                      <span>{cmp.location.address}</span>
                      <span>•</span>
                      <span>Updated {formatRelativeAge(cmp.updatedAt)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy-900">Notifications</h2>
            <Link
              to="/notifications"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              Manage
            </Link>
          </div>
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            {loading ? (
              <LoadingSkeleton rows={2} />
            ) : notifications.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No notifications yet. You will be alerted whenever a department updates your
                complaint.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.slice(0, 5).map((item) => (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900">{item.title}</p>
                      {!item.read ? (
                        <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                          New
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{item.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatRelativeAge(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
