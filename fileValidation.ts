export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_COMPLAINT_IMAGES = 4;
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFile(file: File): FileValidationResult {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: `"${file.name}" has unsupported type (${file.type || 'unknown'}). Upload JPEG, PNG, or WebP images only.`,
    };
  }
  if (file.size <= 0) {
    return {
      valid: false,
      error: `"${file.name}" is empty and cannot be uploaded.`,
    };
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `"${file.name}" is ${sizeMb} MB, exceeding the 5 MB limit.`,
    };
  }
  const lower = file.name.toLowerCase();
  if (!/\.(jpe?g|png|webp)$/.test(lower)) {
    return {
      valid: false,
      error: `"${file.name}" must end with .jpg, .jpeg, .png, or .webp.`,
    };
  }
  return { valid: true };
}

export function validateImageBatch(files: File[], existingCount = 0): FileValidationResult {
  if (existingCount + files.length > MAX_COMPLAINT_IMAGES) {
    return {
      valid: false,
      error: `You can upload at most ${MAX_COMPLAINT_IMAGES} images per report.`,
    };
  }
  for (const file of files) {
    const check = validateImageFile(file);
    if (!check.valid) {
      return check;
    }
  }
  return { valid: true };
}

export function sanitizeStorageFileName(originalName: string): string {
  const base = originalName
    .replace(/\.\.+/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(-60);
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${unique}-${base}`;
}
