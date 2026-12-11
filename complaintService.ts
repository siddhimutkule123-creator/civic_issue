import {
  addDoc,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  Timestamp,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { getFirebaseServices } from '../firebase/config';
import type {
  ActivityLog,
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  InternalNote,
  PaginatedResult,
  PublicTrackingRecord,
  StatusHistoryEntry,
  UserRole,
} from '../types/civic';
import {
  computeSlaDueDate,
  generateTrackingCode,
  getCategoryMeta,
  isComplaintOverdue,
  isValidStatusTransition,
  sanitizeAreaLabel,
} from '../utils/workflow';
import { getDemoPublicTracking, loadDemoState, saveDemoState, updateDemoWorkflow } from './demoStore';
import { uploadComplaintImages } from './storageService';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function toNullableIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return null;
}

function mapComplaintDoc(id: string, data: Record<string, unknown>): Complaint {
  const loc = (data.location as Record<string, unknown> | undefined) ?? {};
  const category = (data.category as ComplaintCategory) ?? 'potholes';
  const categoryMeta = getCategoryMeta(category);
  return {
    id,
    citizenId: String(data.citizenId ?? ''),
    trackingCode: String(data.trackingCode ?? ''),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    category,
    status: (data.status as ComplaintStatus) ?? 'Submitted',
    priority: (data.priority as ComplaintPriority) ?? 'medium',
    imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls.map(String) : [],
    resolutionImageUrls: Array.isArray(data.resolutionImageUrls)
      ? data.resolutionImageUrls.map(String)
      : [],
    location: {
      latitude: Number(loc.latitude ?? 0),
      longitude: Number(loc.longitude ?? 0),
      address: String(loc.address ?? ''),
    },
    assignedOfficerId: data.assignedOfficerId ? String(data.assignedOfficerId) : null,
    departmentId: String(data.departmentId ?? categoryMeta.defaultDepartmentId),
    departmentName: categoryMeta.defaultDepartmentName,
    submissionId: data.submissionId ? String(data.submissionId) : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    resolvedAt: toNullableIso(data.resolvedAt),
    slaDueAt: data.slaDueAt ? String(data.slaDueAt) : undefined,
  };
}

export interface SubmitComplaintParams {
  citizenId: string;
  category: ComplaintCategory;
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  address: string;
  files: File[];
}

export async function submitComplaint(params: SubmitComplaintParams): Promise<Complaint> {
  const categoryMeta = getCategoryMeta(params.category);
  const trackingCode = generateTrackingCode();
  const services = getFirebaseServices();

  if (!services) {
    const state = loadDemoState();
    const duplicate = state.complaints.find(
      (c) =>
        c.citizenId === params.citizenId &&
        c.title.trim().toLowerCase() === params.title.trim().toLowerCase() &&
        Date.now() - Date.parse(c.createdAt) < 120_000
    );
    if (duplicate) {
      throw new Error(
        `A very similar report (${duplicate.trackingCode}) was just submitted. Please check your complaint history.`
      );
    }

    const complaintId = `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const imageUrls = await uploadComplaintImages({
      files: params.files,
      complaintId,
      userId: params.citizenId,
      kind: 'citizen',
    });
    const now = new Date().toISOString();
    const complaint: Complaint = {
      id: complaintId,
      citizenId: params.citizenId,
      trackingCode,
      title: params.title.trim(),
      description: params.description.trim(),
      category: params.category,
      status: 'Submitted',
      priority: 'medium',
      imageUrls,
      resolutionImageUrls: [],
      location: {
        latitude: params.latitude,
        longitude: params.longitude,
        address: params.address.trim(),
      },
      assignedOfficerId: null,
      departmentId: categoryMeta.defaultDepartmentId,
      departmentName: categoryMeta.defaultDepartmentName,
      createdAt: now,
      updatedAt: now,
      resolvedAt: null,
    };

    state.complaints.unshift(complaint);
    state.statusHistory[complaintId] = [
      {
        id: `hist-${Date.now()}`,
        previousStatus: null,
        newStatus: 'Submitted',
        changedBy: params.citizenId,
        changedByRole: 'citizen',
        timestamp: now,
        remarks: 'Complaint registered by citizen.',
      },
    ];
    state.notifications.unshift({
      id: `notif-${Date.now()}`,
      userId: params.citizenId,
      complaintId,
      trackingCode,
      title: 'Complaint Submitted',
      message: `Your report "${complaint.title}" has been assigned tracking ID ${trackingCode}.`,
      read: false,
      createdAt: now,
    });
    state.activityLogs.unshift({
      id: `log-${Date.now()}`,
      actorId: params.citizenId,
      actorRole: 'citizen',
      action: 'COMPLAINT_SUBMITTED',
      resourceId: complaintId,
      details: `Submitted ${trackingCode} (${params.category})`,
      timestamp: now,
    });
    saveDemoState(state);
    return complaint;
  }

  const complaintRef = doc(collection(services.db, 'complaints'));
  const complaintId = complaintRef.id;
  const imageUrls = await uploadComplaintImages({
    files: params.files,
    complaintId,
    userId: params.citizenId,
    kind: 'citizen',
  });

  const batch = writeBatch(services.db);
  const nowIso = new Date().toISOString();
  const submissionId = crypto.randomUUID();
  const slaDueAt = computeSlaDueDate(params.category);

  batch.set(complaintRef, {
    citizenId: params.citizenId,
    trackingCode,
    title: params.title.trim(),
    description: params.description.trim(),
    category: params.category,
    status: 'Submitted',
    priority: 'medium',
    imageUrls,
    resolutionImageUrls: [],
    location: {
      latitude: params.latitude,
      longitude: params.longitude,
      address: params.address.trim(),
    },
    assignedOfficerId: null,
    departmentId: categoryMeta.defaultDepartmentId,
    submissionId,
    slaDueAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    resolvedAt: null,
  });

  const historyRef = doc(collection(complaintRef, 'statusHistory'));
  batch.set(historyRef, {
    previousStatus: null,
    newStatus: 'Submitted',
    changedBy: params.citizenId,
    changedByRole: 'citizen',
    timestamp: serverTimestamp(),
    remarks: 'Complaint registered by citizen.',
  });

  const publicRef = doc(services.db, 'publicTracking', trackingCode);
  batch.set(publicRef, {
    trackingCode,
    complaintId,
    title: params.title.trim(),
    category: params.category,
    status: 'Submitted',
    departmentId: categoryMeta.defaultDepartmentId,
    departmentName: categoryMeta.defaultDepartmentName,
    areaLabel: sanitizeAreaLabel(params.address),
    resolutionImageUrls: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    resolvedAt: null,
    timeline: [
      {
        status: 'Submitted',
        timestamp: nowIso,
        remarks: 'Complaint registered by citizen.',
      },
    ],
  });

  const notifRef = doc(collection(services.db, 'notifications'));
  batch.set(notifRef, {
    userId: params.citizenId,
    complaintId,
    trackingCode,
    title: 'Complaint Submitted',
    message: `Your report "${params.title.trim()}" has been logged with tracking ID ${trackingCode}.`,
    read: false,
    createdAt: serverTimestamp(),
  });

  await batch.commit();

  return {
    id: complaintId,
    citizenId: params.citizenId,
    trackingCode,
    title: params.title.trim(),
    description: params.description.trim(),
    category: params.category,
    status: 'Submitted',
    priority: 'medium',
    imageUrls,
    resolutionImageUrls: [],
    location: {
      latitude: params.latitude,
      longitude: params.longitude,
      address: params.address.trim(),
    },
    assignedOfficerId: null,
    departmentId: categoryMeta.defaultDepartmentId,
    departmentName: categoryMeta.defaultDepartmentName,
    createdAt: nowIso,
    updatedAt: nowIso,
    resolvedAt: null,
  };
}

export async function fetchCitizenComplaints(params: {
  citizenId: string;
  status?: ComplaintStatus | 'ALL';
  pageSize?: number;
  cursor?: unknown | null;
}): Promise<PaginatedResult<Complaint>> {
  const pageSize = params.pageSize ?? 10;
  const services = getFirebaseServices();

  if (!services) {
    const state = loadDemoState();
    let list = state.complaints.filter((c) => c.citizenId === params.citizenId);
    if (params.status && params.status !== 'ALL') {
      list = list.filter((c) => c.status === params.status);
    }
    list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const offset = typeof params.cursor === 'number' ? params.cursor : 0;
    const slice = list.slice(offset, offset + pageSize);
    return {
      items: slice,
      hasMore: offset + pageSize < list.length,
      cursor: offset + pageSize < list.length ? offset + pageSize : null,
    };
  }

  const constraints: QueryConstraint[] = [where('citizenId', '==', params.citizenId)];
  if (params.status && params.status !== 'ALL') {
    constraints.push(where('status', '==', params.status));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  const snap = await getDocs(query(collection(services.db, 'complaints'), ...constraints));
  const hasMore = snap.docs.length > pageSize;
  const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

  return {
    items: docs.map((d) => mapComplaintDoc(d.id, d.data())),
    hasMore,
    cursor: hasMore ? docs[docs.length - 1] ?? null : null,
  };
}

export async function fetchAuthorityComplaints(params: {
  actorRole: UserRole;
  departmentId: string | null;
  status?: ComplaintStatus | 'ALL';
  priority?: ComplaintPriority | 'ALL';
  category?: ComplaintCategory | 'ALL';
  pageSize?: number;
  cursor?: unknown | null;
}): Promise<PaginatedResult<Complaint>> {
  if (params.actorRole === 'citizen') {
    throw new Error('Unauthorized access to authority complaint queue.');
  }

  const pageSize = params.pageSize ?? 20;
  const services = getFirebaseServices();

  if (!services) {
    const state = loadDemoState();
    let list = [...state.complaints];
    if (params.actorRole === 'officer' && params.departmentId) {
      list = list.filter((c) => c.departmentId === params.departmentId);
    }
    if (params.status && params.status !== 'ALL') {
      list = list.filter((c) => c.status === params.status);
    }
    if (params.priority && params.priority !== 'ALL') {
      list = list.filter((c) => c.priority === params.priority);
    }
    if (params.category && params.category !== 'ALL') {
      list = list.filter((c) => c.category === params.category);
    }
    list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const offset = typeof params.cursor === 'number' ? params.cursor : 0;
    const slice = list.slice(offset, offset + pageSize);
    return {
      items: slice,
      hasMore: offset + pageSize < list.length,
      cursor: offset + pageSize < list.length ? offset + pageSize : null,
    };
  }

  const constraints: QueryConstraint[] = [];
  if (params.actorRole === 'officer') {
    constraints.push(where('departmentId', '==', params.departmentId ?? '__none__'));
  }
  if (params.status && params.status !== 'ALL') {
    constraints.push(where('status', '==', params.status));
  } else if (params.priority && params.priority !== 'ALL') {
    constraints.push(where('priority', '==', params.priority));
  } else if (params.category && params.category !== 'ALL') {
    constraints.push(where('category', '==', params.category));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  const snap = await getDocs(query(collection(services.db, 'complaints'), ...constraints));
  const hasMore = snap.docs.length > pageSize;
  const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

  return {
    items: docs.map((d) => mapComplaintDoc(d.id, d.data())),
    hasMore,
    cursor: hasMore ? docs[docs.length - 1] ?? null : null,
  };
}

export async function fetchComplaintById(complaintId: string): Promise<Complaint | null> {
  const services = getFirebaseServices();
  if (!services) {
    return loadDemoState().complaints.find((c) => c.id === complaintId) ?? null;
  }

  const snap = await getDoc(doc(services.db, 'complaints', complaintId));
  if (!snap.exists()) return null;
  return mapComplaintDoc(snap.id, snap.data());
}

export async function fetchComplaintStatusHistory(
  complaintId: string
): Promise<StatusHistoryEntry[]> {
  const services = getFirebaseServices();
  if (!services) {
    return loadDemoState().statusHistory[complaintId] ?? [];
  }

  const snap = await getDocs(
    query(
      collection(services.db, 'complaints', complaintId, 'statusHistory'),
      orderBy('timestamp', 'asc'),
      limit(50)
    )
  );
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      previousStatus: (data.previousStatus as ComplaintStatus | null) ?? null,
      newStatus: (data.newStatus as ComplaintStatus) ?? 'Submitted',
      changedBy: String(data.changedBy ?? ''),
      changedByRole: data.changedByRole as UserRole | undefined,
      timestamp: toIso(data.timestamp),
      remarks: String(data.remarks ?? ''),
    };
  });
}

export async function fetchComplaintInternalNotes(
  complaintId: string,
  actorRole: UserRole
): Promise<InternalNote[]> {
  if (actorRole === 'citizen') {
    return [];
  }
  const services = getFirebaseServices();
  if (!services) {
    return loadDemoState().internalNotes[complaintId] ?? [];
  }

  const snap = await getDocs(
    query(
      collection(services.db, 'complaints', complaintId, 'internalNotes'),
      orderBy('createdAt', 'desc'),
      limit(50)
    )
  );
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      officerId: String(data.officerId ?? ''),
      officerName: String(data.officerName ?? 'Municipal Officer'),
      note: String(data.note ?? ''),
      createdAt: toIso(data.createdAt),
    };
  });
}

export async function addInternalNote(params: {
  complaintId: string;
  officerId: string;
  officerName: string;
  actorRole: UserRole;
  note: string;
}): Promise<InternalNote> {
  if (params.actorRole === 'citizen') {
    throw new Error('Citizens are not permitted to add internal notes.');
  }

  const services = getFirebaseServices();
  if (!services) {
    const state = loadDemoState();
    const entry: InternalNote = {
      id: `note-${Date.now()}`,
      officerId: params.officerId,
      officerName: params.officerName,
      note: params.note.trim(),
      createdAt: new Date().toISOString(),
    };
    const existing = state.internalNotes[params.complaintId] ?? [];
    state.internalNotes[params.complaintId] = [entry, ...existing];
    state.activityLogs.unshift({
      id: `log-${Date.now()}`,
      actorId: params.officerId,
      actorRole: params.actorRole,
      action: 'INTERNAL_NOTE_ADDED',
      resourceId: params.complaintId,
      details: 'Added internal investigation note.',
      timestamp: entry.createdAt,
    });
    saveDemoState(state);
    return entry;
  }

  const ref = await addDoc(
    collection(services.db, 'complaints', params.complaintId, 'internalNotes'),
    {
      officerId: params.officerId,
      officerName: params.officerName,
      note: params.note.trim(),
      createdAt: serverTimestamp(),
    }
  );

  await addDoc(collection(services.db, 'activityLogs'), {
    actorId: params.officerId,
    actorRole: params.actorRole,
    action: 'INTERNAL_NOTE_ADDED',
    resourceId: params.complaintId,
    details: 'Added internal investigation note.',
    timestamp: serverTimestamp(),
  });

  return {
    id: ref.id,
    officerId: params.officerId,
    officerName: params.officerName,
    note: params.note.trim(),
    createdAt: new Date().toISOString(),
  };
}

export async function updateComplaintWorkflow(params: {
  complaintId: string;
  actorId: string;
  actorRole: UserRole;
  actorDepartmentId: string | null;
  newStatus: ComplaintStatus;
  priority: ComplaintPriority;
  assignedOfficerId: string | null;
  departmentId?: string;
  remarks: string;
  resolutionFiles?: File[];
  existingResolutionUrls?: string[];
}): Promise<Complaint> {
  if (params.actorRole === 'citizen') {
    throw new Error('Citizens cannot modify authority-controlled complaint status.');
  }

  let uploadedResolutionUrls: string[] = [];
  if (params.resolutionFiles && params.resolutionFiles.length > 0) {
    uploadedResolutionUrls = await uploadComplaintImages({
      files: params.resolutionFiles,
      complaintId: params.complaintId,
      userId: params.actorId,
      kind: 'resolution',
      departmentId: params.departmentId ?? params.actorDepartmentId ?? 'general',
    });
  }
  const combinedResolutionUrls = [
    ...(params.existingResolutionUrls ?? []),
    ...uploadedResolutionUrls,
  ].slice(0, 4);

  const services = getFirebaseServices();
  if (!services) {
    return updateDemoWorkflow({
      ...params,
      resolutionImageUrls: combinedResolutionUrls,
    });
  }

  // Prefer server-side Cloud Function when deployed; fallback cleanly to rules-enforced Firestore transaction
  try {
    const callable = httpsCallable(services.functions, 'updateComplaintWorkflow');
    await callable({
      complaintId: params.complaintId,
      newStatus: params.newStatus,
      priority: params.priority,
      assignedOfficerId: params.assignedOfficerId,
      departmentId: params.departmentId,
      remarks: params.remarks,
      resolutionImageUrls: combinedResolutionUrls,
    });
    const refreshed = await fetchComplaintById(params.complaintId);
    if (refreshed) return refreshed;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    const shouldFallback =
      code.includes('not-found') ||
      code.includes('unavailable') ||
      code.includes('internal') ||
      code === '';
    if (!shouldFallback) {
      throw err;
    }
  }

  const complaintRef = doc(services.db, 'complaints', params.complaintId);
  await runTransaction(services.db, async (tx) => {
    const snap = await tx.get(complaintRef);
    if (!snap.exists()) {
      throw new Error('Complaint not found.');
    }
    const current = mapComplaintDoc(snap.id, snap.data());
    if (!isValidStatusTransition(current.status, params.newStatus, params.actorRole)) {
      throw new Error(`Invalid transition from ${current.status} to ${params.newStatus}.`);
    }

    const nextDept = params.departmentId ?? current.departmentId;
    const nowIso = new Date().toISOString();

    tx.update(complaintRef, {
      status: params.newStatus,
      priority: params.priority,
      assignedOfficerId: params.assignedOfficerId,
      departmentId: nextDept,
      resolutionImageUrls: combinedResolutionUrls,
      updatedAt: serverTimestamp(),
      resolvedAt:
        params.newStatus === 'Resolved'
          ? current.resolvedAt
            ? Timestamp.fromDate(new Date(current.resolvedAt))
            : serverTimestamp()
          : params.newStatus === 'Under Review'
            ? null
            : current.resolvedAt
              ? Timestamp.fromDate(new Date(current.resolvedAt))
              : null,
    });

    const historyRef = doc(collection(complaintRef, 'statusHistory'));
    tx.set(historyRef, {
      previousStatus: current.status,
      newStatus: params.newStatus,
      changedBy: params.actorId,
      changedByRole: params.actorRole,
      timestamp: serverTimestamp(),
      remarks: params.remarks.trim(),
    });

    const publicRef = doc(services.db, 'publicTracking', current.trackingCode);
    const publicSnap = await tx.get(publicRef);
    const existingTimeline = publicSnap.exists()
      ? ((publicSnap.data().timeline as PublicTrackingRecord['timeline']) ?? [])
      : [];
    const updatedTimeline =
      current.status !== params.newStatus
        ? [
            ...existingTimeline,
            {
              status: params.newStatus,
              timestamp: nowIso,
              remarks: params.remarks.trim(),
            },
          ]
        : existingTimeline;

    tx.set(
      publicRef,
      {
        trackingCode: current.trackingCode,
        complaintId: current.id,
        title: current.title,
        category: current.category,
        status: params.newStatus,
        departmentId: nextDept,
        departmentName: current.departmentName ?? nextDept,
        areaLabel: current.location.address,
        resolutionImageUrls: combinedResolutionUrls,
        createdAt: snap.data().createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
        resolvedAt: params.newStatus === 'Resolved' ? serverTimestamp() : null,
        timeline: updatedTimeline,
      },
      { merge: true }
    );

    if (current.status !== params.newStatus) {
      const notifRef = doc(collection(services.db, 'notifications'));
      tx.set(notifRef, {
        userId: current.citizenId,
        complaintId: current.id,
        trackingCode: current.trackingCode,
        title: `Complaint ${params.newStatus}`,
        message: `Your complaint "${current.title}" (${current.trackingCode}) moved to ${params.newStatus}.`,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    const logRef = doc(collection(services.db, 'activityLogs'));
    tx.set(logRef, {
      actorId: params.actorId,
      actorRole: params.actorRole,
      action:
        current.status !== params.newStatus
          ? 'COMPLAINT_STATUS_UPDATED'
          : 'COMPLAINT_UPDATED',
      resourceId: current.id,
      details: `${current.status} -> ${params.newStatus}: ${params.remarks.trim()}`,
      timestamp: serverTimestamp(),
    });
  });

  const updated = await fetchComplaintById(params.complaintId);
  if (!updated) throw new Error('Complaint disappeared after update.');
  return updated;
}

export async function fetchPublicTrackingByCode(
  trackingCode: string
): Promise<PublicTrackingRecord | null> {
  const normalized = trackingCode.trim().toUpperCase();
  if (normalized.length < 12) return null;

  const services = getFirebaseServices();
  if (!services) {
    return getDemoPublicTracking(normalized);
  }

  const snap = await getDoc(doc(services.db, 'publicTracking', normalized));
  if (!snap.exists()) return null;

  const data = snap.data();
  return {
    trackingCode: String(data.trackingCode ?? normalized),
    complaintId: String(data.complaintId ?? ''),
    title: String(data.title ?? ''),
    category: (data.category as ComplaintCategory) ?? 'potholes',
    status: (data.status as ComplaintStatus) ?? 'Submitted',
    departmentId: String(data.departmentId ?? ''),
    departmentName: String(data.departmentName ?? ''),
    areaLabel: String(data.areaLabel ?? ''),
    resolutionImageUrls: Array.isArray(data.resolutionImageUrls)
      ? data.resolutionImageUrls.map(String)
      : [],
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    resolvedAt: toNullableIso(data.resolvedAt),
    timeline: Array.isArray(data.timeline) ? data.timeline : [],
  };
}

export async function fetchRecentActivityLogs(maxItems = 25): Promise<ActivityLog[]> {
  const services = getFirebaseServices();
  if (!services) {
    return loadDemoState().activityLogs.slice(0, maxItems);
  }

  const snap = await getDocs(
    query(collection(services.db, 'activityLogs'), orderBy('timestamp', 'desc'), limit(maxItems))
  );
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      actorId: String(data.actorId ?? ''),
      actorRole: data.actorRole as UserRole | undefined,
      action: String(data.action ?? ''),
      resourceId: String(data.resourceId ?? ''),
      details: data.details ? String(data.details) : undefined,
      timestamp: toIso(data.timestamp),
    };
  });
}

export interface AuthorityMetricsSummary {
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
  rejected: number;
  overdue: number;
  byCategory: Record<ComplaintCategory, number>;
}

export async function computeAuthoritySummary(
  actorRole: UserRole,
  departmentId: string | null,
  loadedComplaints: Complaint[]
): Promise<AuthorityMetricsSummary> {
  const byCategory: Record<ComplaintCategory, number> = {
    potholes: 0,
    garbage_accumulation: 0,
    water_leakage: 0,
    broken_streetlights: 0,
    drainage_problems: 0,
    damaged_infrastructure: 0,
  };

  for (const c of loadedComplaints) {
    byCategory[c.category] = (byCategory[c.category] ?? 0) + 1;
  }

  const overdue = loadedComplaints.filter((c) => isComplaintOverdue(c)).length;

  const services = getFirebaseServices();
  if (!services) {
    return {
      total: loadedComplaints.length,
      pending: loadedComplaints.filter(
        (c) => c.status === 'Submitted' || c.status === 'Under Review'
      ).length,
      inProgress: loadedComplaints.filter(
        (c) => c.status === 'Assigned' || c.status === 'In Progress'
      ).length,
      resolved: loadedComplaints.filter((c) => c.status === 'Resolved').length,
      rejected: loadedComplaints.filter((c) => c.status === 'Rejected').length,
      overdue,
      byCategory,
    };
  }

  const col = collection(services.db, 'complaints');
  const scopeConstraint: QueryConstraint[] =
    actorRole === 'officer' && departmentId
      ? [where('departmentId', '==', departmentId)]
      : [];

  const [totalSnap, submittedSnap, reviewSnap, assignedSnap, progressSnap, resolvedSnap, rejectedSnap] =
    await Promise.all([
      getCountFromServer(query(col, ...scopeConstraint)),
      getCountFromServer(query(col, ...scopeConstraint, where('status', '==', 'Submitted'))),
      getCountFromServer(query(col, ...scopeConstraint, where('status', '==', 'Under Review'))),
      getCountFromServer(query(col, ...scopeConstraint, where('status', '==', 'Assigned'))),
      getCountFromServer(query(col, ...scopeConstraint, where('status', '==', 'In Progress'))),
      getCountFromServer(query(col, ...scopeConstraint, where('status', '==', 'Resolved'))),
      getCountFromServer(query(col, ...scopeConstraint, where('status', '==', 'Rejected'))),
    ]);

  return {
    total: totalSnap.data().count,
    pending: submittedSnap.data().count + reviewSnap.data().count,
    inProgress: assignedSnap.data().count + progressSnap.data().count,
    resolved: resolvedSnap.data().count,
    rejected: rejectedSnap.data().count,
    overdue,
    byCategory,
  };
}
