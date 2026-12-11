import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseServices } from '../firebase/config';
import type { NotificationItem } from '../types/civic';
import { loadDemoState, saveDemoState } from './demoStore';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export async function fetchUserNotifications(userId: string): Promise<NotificationItem[]> {
  const services = getFirebaseServices();
  if (!services) {
    const state = loadDemoState();
    return state.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  const q = query(
    collection(services.db, 'notifications'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      userId: String(data.userId ?? userId),
      complaintId: String(data.complaintId ?? ''),
      trackingCode: data.trackingCode ? String(data.trackingCode) : undefined,
      title: String(data.title ?? 'Notification'),
      message: String(data.message ?? ''),
      read: Boolean(data.read),
      createdAt: toIso(data.createdAt),
    };
  });
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const services = getFirebaseServices();
  if (!services) {
    const state = loadDemoState();
    state.notifications = state.notifications.map((n) =>
      n.id === notificationId ? { ...n, read: true } : n
    );
    saveDemoState(state);
    return;
  }

  await updateDoc(doc(services.db, 'notifications', notificationId), { read: true });
}

export async function markAllNotificationsRead(userId: string, unreadIds: string[]): Promise<void> {
  if (unreadIds.length === 0) return;
  const services = getFirebaseServices();
  if (!services) {
    const state = loadDemoState();
    state.notifications = state.notifications.map((n) =>
      n.userId === userId ? { ...n, read: true } : n
    );
    saveDemoState(state);
    return;
  }

  const batch = writeBatch(services.db);
  for (const id of unreadIds) {
    batch.update(doc(services.db, 'notifications', id), { read: true });
  }
  await batch.commit();
}
