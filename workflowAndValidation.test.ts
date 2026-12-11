import { describe, expect, it } from 'vitest';
import {
  complaintSchema,
  registerSchema,
  trackingLookupSchema,
  workflowUpdateSchema,
} from '../../src/schemas/civicSchemas';
import {
  MAX_IMAGE_SIZE_BYTES,
  sanitizeStorageFileName,
  validateImageBatch,
  validateImageFile,
} from '../../src/utils/fileValidation';
import {
  generateTrackingCode,
  getAllowedNextStatuses,
  isComplaintOverdue,
  isValidStatusTransition,
} from '../../src/utils/workflow';
import type { Complaint } from '../../src/types/civic';

describe('Workflow transitions & SLA rules', () => {
  it('allows valid officer transitions and blocks invalid jumps', () => {
    expect(isValidStatusTransition('Submitted', 'Under Review', 'officer')).toBe(true);
    expect(isValidStatusTransition('Submitted', 'Assigned', 'officer')).toBe(true);
    expect(isValidStatusTransition('Submitted', 'Resolved', 'officer')).toBe(false);
    expect(isValidStatusTransition('In Progress', 'Resolved', 'officer')).toBe(true);
    expect(isValidStatusTransition('Rejected', 'In Progress', 'admin')).toBe(false);
  });

  it('prevents citizens from modifying any status', () => {
    expect(getAllowedNextStatuses('Submitted', 'citizen')).toEqual([]);
    expect(isValidStatusTransition('Submitted', 'Under Review', 'citizen')).toBe(false);
  });

  it('allows only admins to reopen a Resolved complaint', () => {
    expect(getAllowedNextStatuses('Resolved', 'officer')).toEqual([]);
    expect(getAllowedNextStatuses('Resolved', 'admin')).toEqual(['Under Review']);
    expect(isValidStatusTransition('Resolved', 'Under Review', 'officer')).toBe(false);
    expect(isValidStatusTransition('Resolved', 'Under Review', 'admin')).toBe(true);
  });

  it('generates unique non-guessable tracking codes', () => {
    const a = generateTrackingCode();
    const b = generateTrackingCode();
    expect(a).toMatch(/^CC-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(b).toMatch(/^CC-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(a).not.toBe(b);
  });

  it('detects overdue complaints accurately and excludes Resolved/Rejected', () => {
    const baseComplaint: Complaint = {
      id: 'cmp-1',
      citizenId: 'u-1',
      trackingCode: 'CC-1111-2222-3333',
      title: 'Water leak on Oak St',
      description: 'Leaking pipe near intersection.',
      category: 'water_leakage', // 2d SLA
      status: 'In Progress',
      priority: 'medium',
      imageUrls: [],
      resolutionImageUrls: [],
      location: { latitude: 28.61, longitude: 77.2, address: 'Oak St' },
      assignedOfficerId: null,
      departmentId: 'dept-water',
      createdAt: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
      resolvedAt: null,
    };

    expect(isComplaintOverdue(baseComplaint)).toBe(true);
    expect(isComplaintOverdue({ ...baseComplaint, status: 'Resolved' })).toBe(false);
    expect(isComplaintOverdue({ ...baseComplaint, status: 'Rejected' })).toBe(false);
  });
});

describe('Image file validation & malicious upload protection', () => {
  it('accepts valid JPEG, PNG, and WebP images within 5 MB', () => {
    const jpg = new File([new Uint8Array(1024)], 'pothole.jpg', { type: 'image/jpeg' });
    const png = new File([new Uint8Array(2048)], 'lamp.png', { type: 'image/png' });
    const webp = new File([new Uint8Array(2048)], 'drain.webp', { type: 'image/webp' });

    expect(validateImageFile(jpg).valid).toBe(true);
    expect(validateImageFile(png).valid).toBe(true);
    expect(validateImageFile(webp).valid).toBe(true);
    expect(validateImageBatch([jpg, png, webp]).valid).toBe(true);
  });

  it('rejects non-image, empty, oversized, and mismatched-extension files', () => {
    const exe = new File([new Uint8Array(500)], 'payload.exe', {
      type: 'application/x-msdownload',
    });
    const svg = new File(['<svg></svg>'], 'xss.svg', { type: 'image/svg+xml' });
    const spoofedExt = new File([new Uint8Array(200)], 'script.html', { type: 'image/jpeg' });
    const emptyFile = new File([], 'empty.jpg', { type: 'image/jpeg' });
    const huge = new File([new Uint8Array(MAX_IMAGE_SIZE_BYTES + 1)], 'huge.png', {
      type: 'image/png',
    });

    expect(validateImageFile(exe).valid).toBe(false);
    expect(validateImageFile(svg).valid).toBe(false);
    expect(validateImageFile(spoofedExt).valid).toBe(false);
    expect(validateImageFile(emptyFile).valid).toBe(false);
    expect(validateImageFile(huge).valid).toBe(false);
  });

  it('enforces max 4 images per batch and sanitizes filenames', () => {
    const files = Array.from({ length: 5 }, (_, i) => {
      return new File([new Uint8Array(100)], `img-${i}.jpg`, { type: 'image/jpeg' });
    });
    expect(validateImageBatch(files).valid).toBe(false);
    expect(sanitizeStorageFileName('../../etc/passwd?.png')).not.toContain('..');
  });
});

describe('Zod form & API schemas', () => {
  it('validates complaint coordinates and minimum lengths', () => {
    const valid = complaintSchema.safeParse({
      category: 'potholes',
      title: 'Large pothole at 5th Ave',
      description: 'Very deep asphalt pothole causing vehicles to swerve dangerously.',
      latitude: 28.6139,
      longitude: 77.209,
      address: '5th Avenue, Block C',
    });
    expect(valid.success).toBe(true);

    const badCoords = complaintSchema.safeParse({
      category: 'potholes',
      title: 'Large pothole at 5th Ave',
      description: 'Very deep asphalt pothole causing vehicles to swerve dangerously.',
      latitude: 145,
      longitude: 77.209,
      address: '5th Avenue, Block C',
    });
    expect(badCoords.success).toBe(false);
  });

  it('rejects weak passwords on registration and malformed tracking codes', () => {
    const weakReg = registerSchema.safeParse({
      name: 'Test User',
      email: 'test@example.com',
      phone: '+91 99999 00000',
      password: 'weak',
      confirmPassword: 'weak',
    });
    expect(weakReg.success).toBe(false);

    expect(trackingLookupSchema.safeParse({ trackingCode: 'CC-7A2F-91C4-E08B' }).success).toBe(
      true
    );
    expect(trackingLookupSchema.safeParse({ trackingCode: '123' }).success).toBe(false);
  });

  it('requires remarks on authority workflow updates', () => {
    const missingRemarks = workflowUpdateSchema.safeParse({
      newStatus: 'Under Review',
      priority: 'high',
      assignedOfficerId: null,
      remarks: '',
    });
    expect(missingRemarks.success).toBe(false);
  });
});
