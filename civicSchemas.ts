import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name must be 100 characters or fewer.'),
    email: z.string().trim().email('Enter a valid email address.'),
    phone: z
      .string()
      .trim()
      .min(7, 'Enter a valid contact phone number.')
      .max(20, 'Phone number is too long.')
      .regex(/^[+0-9()\s-]+$/, 'Phone number contains invalid characters.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
      .regex(/[0-9]/, 'Password must include at least one number.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const passwordResetSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(100, 'Name must be 100 characters or fewer.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Enter a valid phone number.')
    .max(20, 'Phone number is too long.')
    .regex(/^[+0-9()\s-]+$/, 'Phone number contains invalid characters.'),
});

export const complaintSchema = z.object({
  category: z.enum([
    'potholes',
    'garbage_accumulation',
    'water_leakage',
    'broken_streetlights',
    'drainage_problems',
    'damaged_infrastructure',
  ]),
  title: z
    .string()
    .trim()
    .min(5, 'Title must be at least 5 characters.')
    .max(160, 'Title must be 160 characters or fewer.'),
  description: z
    .string()
    .trim()
    .min(15, 'Please provide at least 15 characters describing the civic issue.')
    .max(3000, 'Description must be 3000 characters or fewer.'),
  latitude: z
    .number({ invalid_type_error: 'Valid latitude is required.' })
    .min(-90, 'Latitude must be between -90 and 90.')
    .max(90, 'Latitude must be between -90 and 90.'),
  longitude: z
    .number({ invalid_type_error: 'Valid longitude is required.' })
    .min(-180, 'Longitude must be between -180 and 180.')
    .max(180, 'Longitude must be between -180 and 180.'),
  address: z
    .string()
    .trim()
    .min(3, 'Street address or landmark is required (minimum 3 characters).')
    .max(300, 'Address must be 300 characters or fewer.'),
});

export const workflowUpdateSchema = z.object({
  newStatus: z.enum([
    'Submitted',
    'Under Review',
    'Assigned',
    'In Progress',
    'Resolved',
    'Rejected',
  ]),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  assignedOfficerId: z.string().nullable(),
  remarks: z
    .string()
    .trim()
    .min(3, 'Provide brief status remarks for the audit timeline.')
    .max(1000, 'Remarks must be 1000 characters or fewer.'),
});

export const internalNoteSchema = z.object({
  note: z
    .string()
    .trim()
    .min(2, 'Internal note cannot be empty.')
    .max(2000, 'Internal note must be 2000 characters or fewer.'),
});

export const trackingLookupSchema = z.object({
  trackingCode: z
    .string()
    .trim()
    .min(12, 'Enter a valid CivicConnect tracking ID (e.g. CC-XXXX-XXXX-XXXX).')
    .max(40, 'Tracking ID is too long.')
    .regex(/^CC-[A-Z0-9-]+$/i, 'Tracking ID must start with CC- followed by alphanumeric segments.'),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name is required.').max(120),
  serviceArea: z.string().trim().min(2, 'Service area is required.').max(200),
  contactInformation: z.string().trim().min(5, 'Contact information is required.').max(200),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type ComplaintFormInput = z.infer<typeof complaintSchema>;
export type WorkflowUpdateInput = z.infer<typeof workflowUpdateSchema>;
export type InternalNoteInput = z.infer<typeof internalNoteSchema>;
export type DepartmentInput = z.infer<typeof departmentSchema>;
