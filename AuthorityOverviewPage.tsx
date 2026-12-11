import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Wrench,
} from 'lucide-react';
import { CategoryChart } from '../../components/CategoryChart';
import { CivicMapDistribution } from '../../components/CivicMap';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import {
  computeAuthoritySummary,
  fetchAuthorityComplaints,
  fetchRecentActivityLogs,
  type AuthorityMetricsSummary,
} from '../../services/complaintService';
import type { ActivityLog, Complaint } from '../../types/civic';
import { formatRelativeAge, isComplaintOverdue } from '../../utils/workflow';

export function AuthorityOverviewPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [summary, setSummary] = useState<AuthorityMetricsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    Promise.all([
      fetchAuthorityComplaints({
        actorRole: user.role,
        departmentId: user.departmentId,
        pageSize: 100,
      }),
      fetchRecentActivityLogs(12),
    ])
      .then(async ([cmpRes, logList]) => {
        if (!active) return;
        setComplaints(cmpRes.items);
        setLogs(logList);
        const computed = await computeAuthoritySummary(
          user.role,
          user.departmentId,
          cmpRes.items
        );
        if (active) setSummary(computed);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load authority dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  if (loading) {
    return <LoadingSkeleton rows={5} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Municipal Operations Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {user?.role === 'admin'
              ? 'Citywide analytics, SLA monitoring, and geographic distribution across all departments.'
              : `Department queue overview (${user?.departmentId ?? 'Unassigned'}).`}
          </p>
        </div>
        <Link
          to="/authority/complaints"
          className="rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
        >
          Open Complaints Queue
        </Link>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          {error}
        </div>
      ) : null}

      {summary ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Total</span>
              <ClipboardList className="h-4 w-4 text-navy-800" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-navy-900">{summary.total}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Pending</span>
              <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-amber-700">{summary.pending}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>In Progress</span>
              <Wrench className="h-4 w-4 text-sky-600" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-sky-700">{summary.inProgress}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Resolved</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-emerald-700">{summary.resolved}</p>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-rose-700">
              <span>Overdue SLA</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-rose-700">{summary.overdue}</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {summary ? <CategoryChart counts={summary.byCategory} /> : null}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Geographic Distribution</h2>
          <p className="mb-4 text-xs text-slate-500">
            Click any map pin to inspect or update the complaint.
          </p>
          <CivicMapDistribution
            complaints={complaints}
            onSelectComplaint={(cmp) => navigate(`/authority/complaints/${cmp.id}`)}
            heightClassName="h-72"
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900">Priority &amp; Overdue Watchlist</h2>
          <div className="mt-4 space-y-2.5">
            {complaints.slice(0, 6).map((cmp) => {
              const overdue = isComplaintOverdue(cmp);
              return (
                <Link
                  key={cmp.id}
                  to={`/authority/complaints/${cmp.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3.5 hover:border-teal-500"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-teal-700">
                        {cmp.trackingCode}
                      </span>
                      {overdue ? (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                          OVERDUE
                        </span>
                      ) : null}
                    </div>
                    <p className="truncate text-sm font-semibold text-slate-900">{cmp.title}</p>
                  </div>
                  <StatusBadge status={cmp.status} />
                </Link>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-teal-600" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">Recent Activity</h2>
          </div>
          <ul className="mt-4 divide-y divide-slate-100">
            {logs.length === 0 ? (
              <li className="py-6 text-center text-xs text-slate-500">No recent audit logs.</li>
            ) : (
              logs.map((log) => (
                <li key={log.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-xs font-bold text-navy-900">{log.action}</p>
                  {log.details ? (
                    <p className="mt-0.5 text-xs text-slate-600">{log.details}</p>
                  ) : null}
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatRelativeAge(log.timestamp)}
                  </p>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
