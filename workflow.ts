import type {
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  DashboardMetrics,
  UserRole,
} from '../types/civic';

export const COMPLAINT_STATUSES: readonly ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
] as const;

export const COMPLAINT_PRIORITIES: readonly ComplaintPriority[] = [
  'low',
  'medium',
  'high',
  'critical',
] as const;

export const ALLOWED_STATUS_TRANSITIONS: Record<ComplaintStatus, readonly ComplaintStatus[]> = {
  Submitted: ['Under Review', 'Assigned', 'Rejected'],
  'Under Review': ['Assigned', 'In Progress', 'Rejected'],
  Assigned: ['In Progress', 'Under Review', 'Rejected'],
  'In Progress': ['Resolved', 'Assigned', 'Rejected'],
  Resolved: [],
  Rejected: [],
};

export function isValidStatusTransition(
  from: ComplaintStatus,
  to: ComplaintStatus,
  actorRole: UserRole = 'officer'
): boolean {
  if (actorRole === 'citizen') {
    return false;
  }
  if (from === to) {
    return true;
  }
  if (from === 'Resolved' && to === 'Under Review') {
    return actorRole === 'admin';
  }
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

export function canTransitionStatus(
  from: ComplaintStatus,
  to: ComplaintStatus,
  actorRole: UserRole = 'officer'
): boolean {
  return isValidStatusTransition(from, to, actorRole);
}

export function getAllowedNextStatuses(
  current: ComplaintStatus,
  actorRole: UserRole = 'officer'
): readonly ComplaintStatus[] {
  if (actorRole === 'citizen') {
    return [];
  }
  if (current === 'Resolved' && actorRole === 'admin') {
    return ['Under Review'];
  }
  return ALLOWED_STATUS_TRANSITIONS[current];
}

export interface CategoryMetadata {
  value: ComplaintCategory;
  label: string;
  shortLabel: string;
  defaultDepartmentId: string;
  defaultDepartmentName: string;
  slaDays: number;
  description: string;
}

export const CATEGORY_META: Record<ComplaintCategory, CategoryMetadata> = {
  potholes: {
    value: 'potholes',
    label: 'Potholes & Road Damage',
    shortLabel: 'Potholes',
    defaultDepartmentId: 'dept-roads',
    defaultDepartmentName: 'Roads & Highways Department',
    slaDays: 5,
    description: 'Road craters, broken asphalt, damaged speed bumps, and cave-ins.',
  },
  garbage_accumulation: {
    value: 'garbage_accumulation',
    label: 'Garbage Accumulation',
    shortLabel: 'Sanitation',
    defaultDepartmentId: 'dept-sanitation',
    defaultDepartmentName: 'Solid Waste & Sanitation',
    slaDays: 2,
    description: 'Uncollected waste piles, overflowing bins, and illegal dumping.',
  },
  water_leakage: {
    value: 'water_leakage',
    label: 'Water Leakage & Pipe Burst',
    shortLabel: 'Water Supply',
    defaultDepartmentId: 'dept-water',
    defaultDepartmentName: 'Water Supply & Distribution',
    slaDays: 2,
    description: 'Burst water mains, leaking valves, and street flooding from clean water lines.',
  },
  broken_streetlights: {
    value: 'broken_streetlights',
    label: 'Broken Streetlights',
    shortLabel: 'Streetlights',
    defaultDepartmentId: 'dept-electrical',
    defaultDepartmentName: 'Public Lighting & Electrical',
    slaDays: 4,
    description: 'Non-functioning street lamps, exposed wiring, and dark public corridors.',
  },
  drainage_problems: {
    value: 'drainage_problems',
    label: 'Drainage & Storm Sewer',
    shortLabel: 'Drainage',
    defaultDepartmentId: 'dept-drainage',
    defaultDepartmentName: 'Stormwater & Drainage',
    slaDays: 3,
    description: 'Blocked storm drains, sewer overflow, and standing water hazards.',
  },
  damaged_infrastructure: {
    value: 'damaged_infrastructure',
    label: 'Damaged Public Infrastructure',
    shortLabel: 'Infrastructure',
    defaultDepartmentId: 'dept-infra',
    defaultDepartmentName: 'Public Works & Infrastructure',
    slaDays: 7,
    description: 'Broken railings, damaged footpaths, park benches, signage, and civic structures.',
  },
};

export const COMPLAINT_CATEGORIES = Object.values(CATEGORY_META);

export function getCategoryMeta(category: ComplaintCategory): CategoryMetadata {
  return CATEGORY_META[category] ?? CATEGORY_META.potholes;
}

/**
 * Generates a cryptographically random, non-guessable hex tracking identifier
 * such as `CC-8F4A-92C7-E31B`.
 */
export function generateTrackingCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
  return `CC-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

export function computeSlaDueDate(category: ComplaintCategory, fromDate = new Date()): string {
  const slaDays = getCategoryMeta(category).slaDays;
  return new Date(fromDate.getTime() + slaDays * 24 * 60 * 60 * 1000).toISOString();
}

export function isComplaintOverdue(
  complaint: Pick<Complaint, 'status' | 'category' | 'createdAt' | 'slaDueAt'>,
  now = new Date()
): boolean {
  if (complaint.status === 'Resolved' || complaint.status === 'Rejected') {
    return false;
  }
  if (complaint.slaDueAt) {
    const dueTime = Date.parse(complaint.slaDueAt);
    if (!Number.isNaN(dueTime)) {
      return now.getTime() > dueTime;
    }
  }
  const createdMs = Date.parse(complaint.createdAt);
  if (Number.isNaN(createdMs)) return false;
  const slaMs = getCategoryMeta(complaint.category).slaDays * 24 * 60 * 60 * 1000;
  return now.getTime() > createdMs + slaMs;
}

export function sanitizeAreaLabel(address: string): string {
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return parts.slice(-2).join(', ');
  }
  return parts[0] || 'Municipal Jurisdiction';
}

export function computeDashboardMetrics(complaints: Complaint[], now = new Date()): DashboardMetrics {
  const byCategory: Record<ComplaintCategory, number> = {
    potholes: 0,
    garbage_accumulation: 0,
    water_leakage: 0,
    broken_streetlights: 0,
    drainage_problems: 0,
    damaged_infrastructure: 0,
  };

  const byStatus: Record<ComplaintStatus, number> = {
    Submitted: 0,
    'Under Review': 0,
    Assigned: 0,
    'In Progress': 0,
    Resolved: 0,
    Rejected: 0,
  };

  let overdue = 0;

  for (const item of complaints) {
    byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
    byStatus[item.status] = (byStatus[item.status] ?? 0) + 1;
    if (isComplaintOverdue(item, now)) {
      overdue += 1;
    }
  }

  return {
    total: complaints.length,
    pending: byStatus.Submitted + byStatus['Under Review'],
    inProgress: byStatus.Assigned + byStatus['In Progress'],
    resolved: byStatus.Resolved,
    rejected: byStatus.Rejected,
    overdue,
    byCategory,
    byStatus,
  };
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not yet';
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return 'Unknown date';
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(time));
}

export function formatRelativeAge(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return 'recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
