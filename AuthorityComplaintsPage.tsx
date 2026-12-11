import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Search } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useDebounce } from '../../hooks/useDebounce';
import { fetchAuthorityComplaints } from '../../services/complaintService';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from '../../types/civic';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  formatDateTime,
  getCategoryMeta,
  isComplaintOverdue,
} from '../../utils/workflow';

type SortOption = 'newest' | 'oldest' | 'priority' | 'status';

const PRIORITY_RANK: Record<ComplaintPriority, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function AuthorityComplaintsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Complaint[]>([]);
  const [cursor, setCursor] = useState<unknown | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'ALL'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<ComplaintPriority | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<ComplaintCategory | 'ALL'>('ALL');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 250);

  const loadQueue = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetchAuthorityComplaints({
        actorRole: user.role,
        departmentId: user.departmentId,
        status: statusFilter,
        priority: priorityFilter,
        category: categoryFilter,
        pageSize: 20,
      });
      setItems(res.items);
      setCursor(res.cursor);
      setHasMore(res.hasMore);
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter, priorityFilter, categoryFilter]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleLoadMore = async () => {
    if (!user || !hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchAuthorityComplaints({
        actorRole: user.role,
        departmentId: user.departmentId,
        status: statusFilter,
        priority: priorityFilter,
        category: categoryFilter,
        pageSize: 20,
        cursor,
      });
      setItems((prev) => [...prev, ...res.items]);
      setCursor(res.cursor);
      setHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const visibleItems = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const filtered = items.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && c.priority !== priorityFilter) return false;
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      if (overdueOnly && !isComplaintOverdue(c)) return false;
      if (q) {
        const hit =
          c.title.toLowerCase().includes(q) ||
          c.trackingCode.toLowerCase().includes(q) ||
          c.location.address.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'oldest') return Date.parse(a.createdAt) - Date.parse(b.createdAt);
      if (sortBy === 'priority') return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
      if (sortBy === 'status') return a.status.localeCompare(b.status);
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [items, debouncedSearch, statusFilter, priorityFilter, categoryFilter, overdueOnly, sortBy]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-900">Complaints Queue</h1>
        <p className="mt-1 text-sm text-slate-600">
          Search, filter, sort, and manage civic complaints routed to your municipal scope.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="auth-search" className="sr-only">
            Search queue
          </label>
          <input
            id="auth-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search tracking code, title, address..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="auth-status-filter" className="sr-only">
            Filter by status
          </label>
          <select
            id="auth-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ComplaintStatus | 'ALL')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">All Statuses</option>
            {COMPLAINT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="auth-priority-filter" className="sr-only">
            Filter by priority
          </label>
          <select
            id="auth-priority-filter"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as ComplaintPriority | 'ALL')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize"
          >
            <option value="ALL">All Priorities</option>
            {COMPLAINT_PRIORITIES.map((p) => (
              <option key={p} value={p} className="capitalize">
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="auth-category-filter" className="sr-only">
            Filter by category
          </label>
          <select
            id="auth-category-filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ComplaintCategory | 'ALL')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">All Categories</option>
            {COMPLAINT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.shortLabel}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="auth-sort" className="sr-only">
            Sort complaints
          </label>
          <select
            id="auth-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="priority">Sort: Highest Priority</option>
            <option value="status">Sort: Status</option>
          </select>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 lg:col-span-6">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => setOverdueOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-600"
          />
          Show overdue SLA complaints only
        </label>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No complaints match current filters"
          description="Try clearing search or status filters to inspect other municipal reports."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3.5">
                    Tracking ID &amp; Issue
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Priority
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Filed
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleItems.map((cmp) => {
                  const overdue = isComplaintOverdue(cmp);
                  return (
                    <tr key={cmp.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-4">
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
                        <p className="mt-0.5 font-semibold text-slate-900">{cmp.title}</p>
                        <p className="text-xs text-slate-500">{cmp.location.address}</p>
                      </td>
                      <td className="px-4 py-4 text-xs font-medium text-slate-700">
                        {getCategoryMeta(cmp.category).shortLabel}
                      </td>
                      <td className="px-4 py-4">
                        <PriorityBadge priority={cmp.priority} />
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={cmp.status} />
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500">
                        {formatDateTime(cmp.createdAt)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <Link
                          to={`/authority/complaints/${cmp.id}`}
                          className="inline-flex items-center rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {hasMore ? (
            <div className="border-t border-slate-100 p-4 text-center">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {loadingMore ? 'Loading...' : 'Load More Complaints'}
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
