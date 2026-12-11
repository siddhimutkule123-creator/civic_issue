import type { ComplaintCategory } from '../types/civic';
import { COMPLAINT_CATEGORIES } from '../utils/workflow';

interface CategoryChartProps {
  counts: Record<ComplaintCategory, number>;
}

export function CategoryChart({ counts }: CategoryChartProps) {
  const entries = COMPLAINT_CATEGORIES.map((meta) => ({
    ...meta,
    count: counts[meta.value] ?? 0,
  }));
  const total = entries.reduce((sum, item) => sum + item.count, 0);
  const max = Math.max(1, ...entries.map((item) => item.count));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Complaints by Category</h2>
          <p className="text-xs text-slate-500">Distribution across {total} loaded reports</p>
        </div>
      </div>

      <div
        className="mt-5 space-y-3.5"
        role="img"
        aria-label={`Category distribution chart across ${total} complaints`}
      >
        {entries.map((item) => {
          const pct = Math.round((item.count / max) * 100);
          const share = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return (
            <div key={item.value} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{item.label}</span>
                <span className="font-mono font-semibold text-navy-900">
                  {item.count} ({share}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-navy-900 to-teal-600 transition-all duration-500"
                  style={{ width: `${item.count > 0 ? Math.max(pct, 6) : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <table className="sr-only">
        <caption>Complaints by category data summary</caption>
        <thead>
          <tr>
            <th>Category</th>
            <th>Count</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((item) => (
            <tr key={item.value}>
              <td>{item.label}</td>
              <td>{item.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
