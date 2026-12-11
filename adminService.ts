import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { getFirebaseServices } from '../firebase/config';
import type { AccountStatus, Department, UserProfile, UserRole } from '../types/civic';
import { DEFAULT_DEPARTMENTS, loadDemoState, saveDemoState } from './demoStore';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export async function fetchDepartments(): Promise<Department[]> {
  const services = getFirebaseServices();
  if (!services) {
    return loadDemoState().departments;
  }

  const snap = await getDocs(query(collection(services.db, 'departments'), limit(50)));
  if (snap.empty) {
    return DEFAULT_DEPARTMENTS;
  }
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: String(data.name ?? d.id),
      serviceArea: String(data.serviceArea ?? ''),
      contactInformation: String(data.contactInformation ?? ''),
      categories: Array.isArray(data.categories) ? data.categories : [],
    };
  });
}

export async function saveDepartment(department: Department): Promise<void> {
  const services = getFirebaseServices();
  if (!services) {
    const state = loadDemoState();
    const idx = state.departments.findIndex((d) => d.id === department.id);
    if (idx >= 0) {
      state.departments[idx] = department;
    } else {
      state.departments.push(department);
    }
    saveDemoState(state);
    return;
  }

  await setDoc(
    doc(services.db, 'departments', department.id),
    {
      name: department.name,
      serviceArea: department.serviceArea,
      contactInformation: department.contactInformation,
      categories: department.categories,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function fetchUsersForDirectory(params: {
  actorRole: UserRole;
  departmentId?: string | null;
}): Promise<UserProfile[]> {
  const services = getFirebaseServices();
  if (!services) {
    const users = loadDemoState().users;
    if (params.actorRole === 'admin') return users;
    if (params.actorRole === 'officer' && params.departmentId) {
      return users.filter(
        (u) => u.role === 'officer' && u.departmentId === params.departmentId
      );
    }
    return [];
  }

  if (params.actorRole === 'citizen') {
    return [];
  }

  const usersCol = collection(services.db, 'users');
  const q =
    params.actorRole === 'admin'
      ? query(usersCol, orderBy('createdAt', 'desc'), limit(100))
      : query(
          usersCol,
          where('departmentId', '==', params.departmentId ?? '__none__'),
          where('role', '==', 'officer'),
          limit(50)
        );

  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      uid: d.id,
      name: String(data.name ?? ''),
      email: String(data.email ?? ''),
      role: (data.role as UserRole) ?? 'citizen',
      phone: String(data.phone ?? ''),
      createdAt: toIso(data.createdAt),
      departmentId: data.departmentId ? String(data.departmentId) : null,
      accountStatus: (data.accountStatus as AccountStatus) ?? 'active',
    };
  });
}

export async function assignUserRoleAndDepartment(params: {
  actorUid: string;
  targetUserId: string;
  role: UserRole;
  departmentId: string | null;
  accountStatus: AccountStatus;
}): Promise<void> {
  if (params.role === 'officer' && !params.departmentId) {
    throw new Error('Officers must be assigned to a municipal department.');
  }

  const services = getFirebaseServices();
  if (!services) {
    const state = loadDemoState();
    if (params.targetUserId === params.actorUid && params.role !== 'admin') {
      throw new Error('Administrators cannot demote their own active admin role.');
    }
    const idx = state.users.findIndex((u) => u.uid === params.targetUserId);
    if (idx === -1) throw new Error('User not found.');
    const existing = state.users[idx]!;
    state.users[idx] = {
      ...existing,
      role: params.role,
      departmentId: params.role === 'officer' ? params.departmentId : null,
      accountStatus: params.accountStatus,
    };
    state.activityLogs.unshift({
      id: `log-${Date.now()}`,
      actorId: params.actorUid,
      actorRole: 'admin',
      action: 'USER_ROLE_UPDATED',
      resourceId: params.targetUserId,
      details: `Updated role=${params.role}, department=${params.departmentId ?? 'none'}, status=${params.accountStatus}`,
      timestamp: new Date().toISOString(),
    });
    saveDemoState(state);
    return;
  }

  const callable = httpsCallable(services.functions, 'assignUserRole');
  await callable({
    targetUserId: params.targetUserId,
    role: params.role,
    departmentId: params.role === 'officer' ? params.departmentId : null,
    accountStatus: params.accountStatus,
  });
}
