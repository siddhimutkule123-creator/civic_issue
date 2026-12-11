import { CheckCircle2, Clock } from 'lucide-react';
import type { PublicTimelineItem, StatusHistoryEntry } from '../types/civic';
import { formatDateTime } from '../utils/workflow';
import { StatusBadge } from './StatusBadge';

type TimelineEntry = StatusHistoryEntry | PublicTimelineItem;

function isFullHistory(entry: TimelineEntry): entry is StatusHistoryEntry {
  return 'newStatus' in entry;
}

export function StatusTimeline({ entries }: { entries: TimelineEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="text-sm text-slate-500">No workflow transitions recorded yet.</p>
    );
  }

  return (
    <ol className="relative space-y-5 border-l-2 border-slate-200 pl-6" aria-label="Status timeline">
      {entries.map((entry, idx) => {
        const status = isFullHistory(entry) ? entry.newStatus : entry.status;
        const isLast = idx === entries.length - 1;
        return (
          <li key={isFullHistory(entry) ? entry.id : `${entry.timestamp}-${idx}`} className="relative">
            <span
              className={`absolute -left-[33px] flex h-6 w-6 items-center justify-center rounded-full border-2 bg-white ${
                status === 'Resolved'
                  ? 'border-emerald-600 text-emerald-600'
                  : isLast
                    ? 'border-teal-600 text-teal-600'
                    : 'border-slate-300 text-slate-500'
              }`}
              aria-hidden="true"
            >
              {status === 'Resolved' ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
            </span>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge status={status} />
                <time dateTime={entry.timestamp} className="text-xs font-medium text-slate-500">
                  {formatDateTime(entry.timestamp)}
                </time>
              </div>
              <p className="mt-2 text-sm text-slate-700">{entry.remarks}</p>
              {isFullHistory(entry) && entry.changedByRole ? (
                <p className="mt-1 text-xs text-slate-500">
                  Updated by <span className="font-medium capitalize">{entry.changedByRole}</span>
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
