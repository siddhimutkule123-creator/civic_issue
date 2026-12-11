import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import type { NotificationItem } from '../types/civic';
import { formatDateTime } from '../utils/workflow';

export function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await fetchUserNotifications(user.uid);
      setItems(list);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const unreadIds = items.filter((n) => !n.read).map((n) => n.id);

  const handleMarkOne = async (id: string) => {
    await markNotificationRead(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const handleMarkAll = async () => {
    if (!user || unreadIds.length === 0) return;
    await markAllNotificationsRead(user.uid, unreadIds);
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-600">
            Status updates and confirmations for your submitted civic reports.
          </p>
        </div>
        {unreadIds.length > 0 ? (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4 text-teal-600" aria-hidden="true" />
            Mark All Read ({unreadIds.length})
          </button>
        ) : null}
      </div>

      <div className="mt-6">
        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You are all caught up"
            description="No notifications have been issued for your account yet."
          />
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={item.id}
                className={`rounded-2xl border p-5 shadow-xs ${
                  item.read ? 'border-slate-200 bg-white' : 'border-teal-300 bg-teal-50/40'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-slate-900">{item.title}</h2>
                      {!item.read ? (
                        <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          Unread
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{item.message}</p>
                    <p className="mt-2 text-xs text-slate-500">{formatDateTime(item.createdAt)}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.complaintId ? (
                      <Link
                        to={`/complaints/${item.complaintId}`}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                      >
                        View Report
                      </Link>
                    ) : null}
                    {!item.read ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkOne(item.id)}
                        className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
                      >
                        Mark Read
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
