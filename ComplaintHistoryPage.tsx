import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, FilePlus2, Search } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { fetchCitizenComplaints } from '../services/complaintService';
import type { Complaint, ComplaintStatus } from '../types/civic';
import { COMPLAINT_STATUSES, formatDateTime, getCategoryMeta } from '../utils/workflow';

export function ComplaintHistoryPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Complaint[]>([]);
  const [cursor, setCursor] = useState<unknown | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'ALL'>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 250);

  const loadInitial = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetchCitizenComplaints({
        citizenId: user.uid,
        status: statusFilter,
        pageSize: 10,
      });
      setItems(res.items);
      setCursor(res.cursor);
      setHasMore(res.hasMore);
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handleLoadMore = async () => {
    if (!user || !hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchCitizenComplaints({
        citizenId: user.uid,
        status: statusFilter,
        pageSize: 10,
        cursor,
      });
      setItems((prev) => [...prev, ...res.items]);
      setCursor(res.cursor);
      setHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.trackingCode.toLowerCase().includes(q) ||
        c.location.address.toLowerCase().includes(q)
    );
  }, [items, debouncedSearch]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">Complaint History</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review every issue you have submitted and inspect authorized status timelines.
          </p>
        </div>
        <Link
          to="/report"
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
        >
          <FilePlus2 className="h-4 w-4 text-teal-400" aria-hidden="true" />
          New Report
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="history-search" className="sr-only">
            Search complaints
          </label>
          <input
            id="history-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by tracking ID, title, or street address..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="history-status-filter" className="sr-only">
            Filter by status
          </label>
          <select
            id="history-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ComplaintStatus | 'ALL')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:w-48"
          >
            <option value="ALL">All Statuses</option>
            {COMPLAINT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6">
        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No matching complaints"
            description="Adjust your search filter or report a new civic infrastructure issue."
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((cmp) => (
              <Link
                key={cmp.id}
                to={`/complaints/${cmp.id}`}
                className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-teal-500/60"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-teal-700">
                      {cmp.trackingCode}
                    </span>
                    <h2 className="mt-1 text-base font-bold text-slate-900">{cmp.title}</h2>
                  </div>
                  <StatusBadge status={cmp.status} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span>{getCategoryMeta(cmp.category).label}</span>
                  <span>•</span>
                  <span>{cmp.location.address}</span>
                  <span>•</span>
                  <span>Filed {formatDateTime(cmp.createdAt)}</span>
                </div>
              </Link>
            ))}

            {hasMore ? (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {loadingMore ? 'Loading...' : 'Load More Complaints'}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
