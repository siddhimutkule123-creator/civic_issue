export type UserRole = 'citizen' | 'officer' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Rejected';

export type ComplaintCategory =
  | 'potholes'
  | 'garbage_accumulation'
  | 'water_leakage'
  | 'broken_streetlights'
  | 'drainage_problems'
  | 'damaged_infrastructure';

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'critical';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  departmentId: string | null;
  accountStatus: AccountStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface ComplaintLocation {
  latitude: number;
  longitude: number;
  address: string;
}

export interface Complaint {
  id: string;
  trackingCode: string;
  citizenId: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  imageUrls: string[];
  resolutionImageUrls: string[];
  location: ComplaintLocation;
  assignedOfficerId: string | null;
  departmentId: string;
  departmentName?: string;
  submissionId?: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  slaDueAt?: string;
}

export interface StatusHistoryEntry {
  id: string;
  previousStatus: ComplaintStatus | null;
  newStatus: ComplaintStatus;
  changedBy: string;
  changedByRole?: UserRole;
  timestamp: string;
  remarks: string;
}

export interface InternalNote {
  id: string;
  officerId: string;
  officerName: string;
  note: string;
  createdAt: string;
}

export interface Department {
  id: string;
  name: string;
  serviceArea: string;
  contactInformation: string;
  categories: ComplaintCategory[];
  createdAt?: string;
  updatedAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  complaintId: string;
  trackingCode?: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export type AppNotification = NotificationItem;

export interface ActivityLog {
  id: string;
  actorId: string;
  actorRole?: UserRole;
  action: string;
  resourceId: string;
  details?: string;
  timestamp: string;
}

export interface PublicTimelineItem {
  status: ComplaintStatus;
  remarks: string;
  timestamp: string;
}

export interface PublicTrackingRecord {
  trackingCode: string;
  complaintId: string;
  title: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  departmentId: string;
  departmentName: string;
  areaLabel: string;
  resolutionImageUrls: string[];
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  timeline: PublicTimelineItem[];
}

export interface PaginatedResult<T> {
  items: T[];
  hasMore: boolean;
  cursor: unknown | null;
}

export interface ComplaintQueryFilters {
  search?: string;
  status?: ComplaintStatus | 'ALL';
  category?: ComplaintCategory | 'ALL';
  priority?: ComplaintPriority | 'ALL';
  departmentId?: string | 'ALL';
  overdueOnly?: boolean;
  sortBy?: 'newest' | 'oldest' | 'priority' | 'status';
  pageSize?: number;
}

export interface DashboardMetrics {
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
  rejected: number;
  overdue: number;
  byCategory: Record<ComplaintCategory, number>;
  byStatus: Record<ComplaintStatus, number>;
}
