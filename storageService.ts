import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getFirebaseServices } from '../firebase/config';
import { sanitizeStorageFileName, validateImageBatch } from '../utils/fileValidation';

export async function uploadComplaintImages(params: {
  files: File[];
  complaintId: string;
  userId: string;
  kind: 'citizen' | 'resolution';
  departmentId?: string;
}): Promise<string[]> {
  const { files, complaintId, userId, kind, departmentId } = params;
  if (files.length === 0) return [];

  const validation = validateImageBatch(files);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid image upload.');
  }

  const services = getFirebaseServices();
  if (!services) {
    // Demo mode local preview URLs
    return Promise.all(
      files.map(
        (file) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
            reader.readAsDataURL(file);
          })
      )
    );
  }

  const uploadedUrls: string[] = [];
  for (const file of files) {
    const safeName = sanitizeStorageFileName(file.name);
    const path =
      kind === 'citizen'
        ? `complaints/citizens/${userId}/${complaintId}/${safeName}`
        : `complaints/resolutions/${departmentId ?? 'general'}/${complaintId}/${safeName}`;

    const storageRef = ref(services.storage, path);
    const snapshot = await uploadBytes(storageRef, file, {
      contentType: file.type,
      customMetadata: {
        uploadedBy: userId,
        complaintId,
      },
    });
    const url = await getDownloadURL(snapshot.ref);
    uploadedUrls.push(url);
  }

  return uploadedUrls;
}
