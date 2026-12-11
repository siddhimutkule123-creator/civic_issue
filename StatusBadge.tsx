import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  Send,
  UserCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { ComplaintPriority, ComplaintStatus } from '../types/civic';

const STATUS_CONFIG: Record<
  ComplaintStatus,
  { classes: string; icon: typeof Clock; label: string }
> = {
  Submitted: {
    classes: 'border-slate-300 bg-slate-100 text-slate-800',
    icon: Send,
    label: 'Submitted',
  },
  'Under Review': {
    classes: 'border-amber-300 bg-amber-50 text-amber-900',
    icon: Eye,
    label: 'Under Review',
  },
  Assigned: {
    classes: 'border-indigo-300 bg-indigo-50 text-indigo-900',
    icon: UserCheck,
    label: 'Assigned',
  },
  'In Progress': {
    classes: 'border-sky-300 bg-sky-50 text-sky-900',
    icon: Wrench,
    label: 'In Progress',
  },
  Resolved: {
    classes: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    icon: CheckCircle2,
    label: 'Resolved',
  },
  Rejected: {
    classes: 'border-rose-300 bg-rose-50 text-rose-900',
    icon: XCircle,
    label: 'Rejected',
  },
};

export function StatusBadge({ status }: { status: ComplaintStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.Submitted;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

const PRIORITY_CONFIG: Record<
  ComplaintPriority,
  { classes: string; label: string; urgent: boolean }
> = {
  low: { classes: 'border-slate-200 bg-slate-50 text-slate-700', label: 'Low', urgent: false },
  medium: { classes: 'border-teal-200 bg-teal-50 text-teal-900', label: 'Medium', urgent: false },
  high: { classes: 'border-orange-300 bg-orange-50 text-orange-900', label: 'High', urgent: true },
  critical: { classes: 'border-rose-300 bg-rose-50 text-rose-900', label: 'Critical', urgent: true },
};

export function PriorityBadge({ priority }: { priority: ComplaintPriority }) {
  const cfg = PRIORITY_CONFIG[priority] ?? PRIORITY_CONFIG.medium;
  const Icon = cfg.urgent ? AlertTriangle : Flag;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${cfg.classes}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
