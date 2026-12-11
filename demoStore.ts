import type {
  ActivityLog,
  Complaint,
  ComplaintStatus,
  Department,
  InternalNote,
  NotificationItem,
  PublicTrackingRecord,
  StatusHistoryEntry,
  UserProfile,
  UserRole,
} from '../types/civic';
import { getCategoryMeta, isValidStatusTransition } from '../utils/workflow';

const STORAGE_KEY = 'civicconnect_demo_store_v1';

export interface DemoStoreState {
  currentUserId: string | null;
  users: UserProfile[];
  departments: Department[];
  complaints: Complaint[];
  statusHistory: Record<string, StatusHistoryEntry[]>;
  internalNotes: Record<string, InternalNote[]>;
  notifications: NotificationItem[];
  activityLogs: ActivityLog[];
}

const DEFAULT_DEPARTMENTS: Department[] = [
  {
    id: 'dept-roads',
    name: 'Roads & Highways Department',
    serviceArea: 'Citywide Arterial & Neighborhood Streets',
    contactInformation: 'roads-helpdesk@civicconnect.gov • Ext. 4100',
    categories: ['potholes'],
  },
  {
    id: 'dept-sanitation',
    name: 'Solid Waste & Sanitation',
    serviceArea: 'Municipal Wards 1–24',
    contactInformation: 'sanitation@civicconnect.gov • Ext. 4200',
    categories: ['garbage_accumulation'],
  },
  {
    id: 'dept-water',
    name: 'Water Supply & Distribution',
    serviceArea: 'Metro Water Grid Zones A–D',
    contactInformation: 'waterworks@civicconnect.gov • Ext. 4300',
    categories: ['water_leakage'],
  },
  {
    id: 'dept-electrical',
    name: 'Public Lighting & Electrical',
    serviceArea: 'Streetlight Corridors & Civic Plazas',
    contactInformation: 'lighting@civicconnect.gov • Ext. 4400',
    categories: ['broken_streetlights'],
  },
  {
    id: 'dept-drainage',
    name: 'Stormwater & Drainage',
    serviceArea: 'Stormwater Basins & Culverts',
    contactInformation: 'drainage@civicconnect.gov • Ext. 4500',
    categories: ['drainage_problems'],
  },
  {
    id: 'dept-infra',
    name: 'Public Works & Infrastructure',
    serviceArea: 'Parks, Sidewalks & Municipal Facilities',
    contactInformation: 'publicworks@civicconnect.gov • Ext. 4600',
    categories: ['damaged_infrastructure'],
  },
];

function createInitialDemoState(): DemoStoreState {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const daysAgo = (d: number) => new Date(now - d * 24 * 3600 * 1000).toISOString();

  const users: UserProfile[] = [
    {
      uid: 'demo-citizen-1',
      name: 'Aarav Sharma',
      email: 'citizen.demo@civicconnect.local',
      role: 'citizen',
      phone: '+91 98765 00101',
      createdAt: daysAgo(45),
      departmentId: null,
      accountStatus: 'active',
    },
    {
      uid: 'demo-officer-1',
      name: 'Inspector Meera Nair',
      email: 'officer.demo@civicconnect.local',
      role: 'officer',
      phone: '+91 98765 00202',
      createdAt: daysAgo(90),
      departmentId: 'dept-roads',
      accountStatus: 'active',
    },
    {
      uid: 'demo-admin-1',
      name: 'Director Vikram Rao',
      email: 'admin.demo@civicconnect.local',
      role: 'admin',
      phone: '+91 98765 00303',
      createdAt: daysAgo(120),
      departmentId: null,
      accountStatus: 'active',
    },
  ];

  const complaints: Complaint[] = [
    {
      id: 'cmp-demo-101',
      citizenId: 'demo-citizen-1',
      trackingCode: 'CC-7A2F-91C4-E08B',
      title: 'Deep pothole near Connaught Outer Circle crosswalk',
      description:
        'A wide asphalt depression has formed right before the pedestrian crossing, causing two-wheelers to swerve abruptly during evening traffic.',
      category: 'potholes',
      status: 'In Progress',
      priority: 'high',
      imageUrls: [],
      resolutionImageUrls: [],
      location: {
        latitude: 28.6328,
        longitude: 77.2197,
        address: 'Outer Circle Block B, Connaught Place',
      },
      assignedOfficerId: 'demo-officer-1',
      departmentId: 'dept-roads',
      departmentName: 'Roads & Highways Department',
      createdAt: daysAgo(7),
      updatedAt: hoursAgo(6),
      resolvedAt: null,
    },
    {
      id: 'cmp-demo-102',
      citizenId: 'demo-citizen-1',
      trackingCode: 'CC-3D9E-44B1-A52C',
      title: 'Burst water main valve leaking continuously on Elm Avenue',
      description:
        'Clean municipal supply water has been leaking onto the roadway since early morning, creating low pressure in nearby apartment blocks.',
      category: 'water_leakage',
      status: 'Submitted',
      priority: 'medium',
      imageUrls: [],
      resolutionImageUrls: [],
      location: {
        latitude: 28.6139,
        longitude: 77.209,
        address: '14 Elm Avenue, Sector 4',
      },
      assignedOfficerId: null,
      departmentId: 'dept-water',
      departmentName: 'Water Supply & Distribution',
      createdAt: daysAgo(4),
      updatedAt: daysAgo(4),
      resolvedAt: null,
    },
    {
      id: 'cmp-demo-103',
      citizenId: 'demo-citizen-1',
      trackingCode: 'CC-9C11-88F0-B74D',
      title: 'Three consecutive LED streetlights out along Station Road',
      description:
        'The stretch between Bus Bay 3 and the pedestrian overbridge is completely unlit after 6:30 PM.',
      category: 'broken_streetlights',
      status: 'Resolved',
      priority: 'medium',
      imageUrls: [],
      resolutionImageUrls: [],
      location: {
        latitude: 28.6245,
        longitude: 77.2312,
        address: 'Station Road near Bus Bay 3',
      },
      assignedOfficerId: 'demo-officer-1',
      departmentId: 'dept-electrical',
      departmentName: 'Public Lighting & Electrical',
      createdAt: daysAgo(10),
      updatedAt: daysAgo(2),
      resolvedAt: daysAgo(2),
    },
  ];

  const statusHistory: Record<string, StatusHistoryEntry[]> = {
    'cmp-demo-101': [
      {
        id: 'hist-1',
        previousStatus: null,
        newStatus: 'Submitted',
        changedBy: 'demo-citizen-1',
        changedByRole: 'citizen',
        timestamp: daysAgo(7),
        remarks: 'Complaint submitted by citizen.',
      },
      {
        id: 'hist-2',
        previousStatus: 'Submitted',
        newStatus: 'Assigned',
        changedBy: 'demo-admin-1',
        changedByRole: 'admin',
        timestamp: daysAgo(5),
        remarks: 'Assigned to Roads & Highways field inspection team.',
      },
      {
        id: 'hist-3',
        previousStatus: 'Assigned',
        newStatus: 'In Progress',
        changedBy: 'demo-officer-1',
        changedByRole: 'officer',
        timestamp: hoursAgo(6),
        remarks: 'Cold-mix asphalt patching crew dispatched to site.',
      },
    ],
    'cmp-demo-102': [
      {
        id: 'hist-4',
        previousStatus: null,
        newStatus: 'Submitted',
        changedBy: 'demo-citizen-1',
        changedByRole: 'citizen',
        timestamp: daysAgo(4),
        remarks: 'Complaint submitted by citizen.',
      },
    ],
    'cmp-demo-103': [
      {
        id: 'hist-5',
        previousStatus: null,
        newStatus: 'Submitted',
        changedBy: 'demo-citizen-1',
        changedByRole: 'citizen',
        timestamp: daysAgo(10),
        remarks: 'Complaint submitted by citizen.',
      },
      {
        id: 'hist-6',
        previousStatus: 'Submitted',
        newStatus: 'In Progress',
        changedBy: 'demo-officer-1',
        changedByRole: 'officer',
        timestamp: daysAgo(4),
        remarks: 'Electrical maintenance crew inspected feeder box.',
      },
      {
        id: 'hist-7',
        previousStatus: 'In Progress',
        newStatus: 'Resolved',
        changedBy: 'demo-officer-1',
        changedByRole: 'officer',
        timestamp: daysAgo(2),
        remarks: 'Replaced faulty relay and three LED luminaires. Verified at dusk.',
      },
    ],
  };

  const internalNotes: Record<string, InternalNote[]> = {
    'cmp-demo-101': [
      {
        id: 'note-1',
        officerId: 'demo-officer-1',
        officerName: 'Inspector Meera Nair',
        note: 'Barricades placed around crater pending hot-mix resurfacing window.',
        createdAt: hoursAgo(12),
      },
    ],
  };

  const notifications: NotificationItem[] = [
    {
      id: 'notif-1',
      userId: 'demo-citizen-1',
      complaintId: 'cmp-demo-101',
      trackingCode: 'CC-7A2F-91C4-E08B',
      title: 'Complaint In Progress',
      message: 'Cold-mix asphalt patching crew dispatched for your Outer Circle pothole report.',
      read: false,
      createdAt: hoursAgo(6),
    },
    {
      id: 'notif-2',
      userId: 'demo-citizen-1',
      complaintId: 'cmp-demo-103',
      trackingCode: 'CC-9C11-88F0-B74D',
      title: 'Complaint Resolved',
      message: 'Three LED streetlights along Station Road have been repaired and verified.',
      read: true,
      createdAt: daysAgo(2),
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: 'log-1',
      actorId: 'demo-officer-1',
      actorRole: 'officer',
      action: 'COMPLAINT_STATUS_UPDATED',
      resourceId: 'cmp-demo-101',
      details: 'Assigned -> In Progress: Asphalt crew dispatched.',
      timestamp: hoursAgo(6),
    },
    {
      id: 'log-2',
      actorId: 'demo-officer-1',
      actorRole: 'officer',
      action: 'COMPLAINT_STATUS_UPDATED',
      resourceId: 'cmp-demo-103',
      details: 'In Progress -> Resolved: Replaced faulty relay and luminaires.',
      timestamp: daysAgo(2),
    },
  ];

  return {
    currentUserId: null,
    users,
    departments: DEFAULT_DEPARTMENTS,
    complaints,
    statusHistory,
    internalNotes,
    notifications,
    activityLogs,
  };
}

let memoryDemoState: DemoStoreState | null = null;

function safeLocalStorageGet(): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage || typeof window.localStorage.getItem !== 'function') {
      return null;
    }
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function safeLocalStorageSet(value: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.setItem === 'function') {
      window.localStorage.setItem(STORAGE_KEY, value);
    }
  } catch {
    // Ignore storage quota or Node localStorage availability errors.
  }
}

export function loadDemoState(): DemoStoreState {
  if (memoryDemoState) {
    return memoryDemoState;
  }
  const raw = safeLocalStorageGet();
  if (!raw) {
    const initial = createInitialDemoState();
    memoryDemoState = initial;
    safeLocalStorageSet(JSON.stringify(initial));
    return initial;
  }
  try {
    const parsed = JSON.parse(raw) as DemoStoreState;
    memoryDemoState = parsed;
    return parsed;
  } catch {
    const initial = createInitialDemoState();
    memoryDemoState = initial;
    return initial;
  }
}

export function saveDemoState(state: DemoStoreState): void {
  memoryDemoState = state;
  safeLocalStorageSet(JSON.stringify(state));
}

export function resetDemoState(): DemoStoreState {
  const initial = createInitialDemoState();
  memoryDemoState = initial;
  safeLocalStorageSet(JSON.stringify(initial));
  return initial;
}

export function getDemoPublicTracking(trackingCode: string): PublicTrackingRecord | null {
  const state = loadDemoState();
  const normalized = trackingCode.trim().toUpperCase();
  const complaint = state.complaints.find((c) => c.trackingCode.toUpperCase() === normalized);
  if (!complaint) return null;

  const history = state.statusHistory[complaint.id] ?? [];
  const deptName =
    state.departments.find((d) => d.id === complaint.departmentId)?.name ??
    getCategoryMeta(complaint.category).defaultDepartmentName;

  return {
    trackingCode: complaint.trackingCode,
    complaintId: complaint.id,
    title: complaint.title,
    category: complaint.category,
    status: complaint.status,
    departmentId: complaint.departmentId,
    departmentName: deptName,
    areaLabel: complaint.location.address,
    resolutionImageUrls: complaint.resolutionImageUrls,
    createdAt: complaint.createdAt,
    updatedAt: complaint.updatedAt,
    resolvedAt: complaint.resolvedAt,
    timeline: history.map((entry) => ({
      status: entry.newStatus,
      timestamp: entry.timestamp,
      remarks: entry.remarks,
    })),
  };
}

export function updateDemoWorkflow(params: {
  complaintId: string;
  actorId: string;
  actorRole: UserRole;
  actorDepartmentId: string | null;
  newStatus: ComplaintStatus;
  priority: Complaint['priority'];
  assignedOfficerId: string | null;
  departmentId?: string;
  remarks: string;
  resolutionImageUrls?: string[];
}): Complaint {
  const state = loadDemoState();
  const idx = state.complaints.findIndex((c) => c.id === params.complaintId);
  if (idx === -1) {
    throw new Error('Complaint not found.');
  }

  const current = state.complaints[idx]!;
  if (params.actorRole === 'citizen') {
    throw new Error('Citizens cannot modify authority-controlled complaint status.');
  }
  if (params.actorRole === 'officer' && current.departmentId !== params.actorDepartmentId) {
    throw new Error('Officers can only update complaints assigned to their department.');
  }
  if (!isValidStatusTransition(current.status, params.newStatus, params.actorRole)) {
    throw new Error(`Invalid transition from ${current.status} to ${params.newStatus}.`);
  }

  const now = new Date().toISOString();
  const nextDeptId = params.departmentId ?? current.departmentId;
  const deptName =
    state.departments.find((d) => d.id === nextDeptId)?.name ?? current.departmentName;

  const updated: Complaint = {
    ...current,
    status: params.newStatus,
    priority: params.priority,
    assignedOfficerId: params.assignedOfficerId,
    departmentId: nextDeptId,
    departmentName: deptName,
    resolutionImageUrls: params.resolutionImageUrls ?? current.resolutionImageUrls,
    updatedAt: now,
    resolvedAt: params.newStatus === 'Resolved' ? current.resolvedAt ?? now : params.newStatus === 'Under Review' ? null : current.resolvedAt,
  };

  state.complaints[idx] = updated;

  const historyList = state.statusHistory[current.id] ?? [];
  historyList.push({
    id: `hist-${Date.now()}`,
    previousStatus: current.status,
    newStatus: params.newStatus,
    changedBy: params.actorId,
    changedByRole: params.actorRole,
    timestamp: now,
    remarks: params.remarks,
  });
  state.statusHistory[current.id] = historyList;

  if (current.status !== params.newStatus) {
    state.notifications.unshift({
      id: `notif-${Date.now()}`,
      userId: current.citizenId,
      complaintId: current.id,
      trackingCode: current.trackingCode,
      title: `Complaint ${params.newStatus}`,
      message: `Your complaint "${current.title}" (${current.trackingCode}) is now ${params.newStatus}.`,
      read: false,
      createdAt: now,
    });
  }

  state.activityLogs.unshift({
    id: `log-${Date.now()}`,
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: current.status !== params.newStatus ? 'COMPLAINT_STATUS_UPDATED' : 'COMPLAINT_UPDATED',
    resourceId: current.id,
    details: `${current.status} -> ${params.newStatus}: ${params.remarks}`,
    timestamp: now,
  });

  saveDemoState(state);
  return updated;
}

export { DEFAULT_DEPARTMENTS };
