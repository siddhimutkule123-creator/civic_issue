import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ImagePlus,
  Lock,
  MapPin,
  Save,
  Send,
} from 'lucide-react';
import { CivicMapPicker } from '../../components/CivicMap';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { StatusTimeline } from '../../components/StatusTimeline';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  internalNoteSchema,
  workflowUpdateSchema,
  type InternalNoteInput,
  type WorkflowUpdateInput,
} from '../../schemas/civicSchemas';
import { fetchDepartments, fetchUsersForDirectory } from '../../services/adminService';
import {
  addInternalNote,
  fetchComplaintById,
  fetchComplaintInternalNotes,
  fetchComplaintStatusHistory,
  updateComplaintWorkflow,
} from '../../services/complaintService';
import type {
  Complaint,
  Department,
  InternalNote,
  StatusHistoryEntry,
  UserProfile,
} from '../../types/civic';
import { validateImageBatch } from '../../utils/fileValidation';
import {
  COMPLAINT_PRIORITIES,
  formatDateTime,
  getAllowedNextStatuses,
  getCategoryMeta,
} from '../../utils/workflow';

export function AuthorityComplaintDetailPage() {
  const { complaintId } = useParams<{ complaintId: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [notes, setNotes] = useState<InternalNote[]>([]);
  const [officers, setOfficers] = useState<UserProfile[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [resolutionFiles, setResolutionFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    if (!complaintId || !user) return;
    setLoading(true);
    try {
      const [cmp, hist, internalList, officerList, deptList] = await Promise.all([
        fetchComplaintById(complaintId),
        fetchComplaintStatusHistory(complaintId),
        fetchComplaintInternalNotes(complaintId, user.role),
        fetchUsersForDirectory({
          actorRole: user.role,
          departmentId: user.departmentId,
        }),
        fetchDepartments(),
      ]);
      setComplaint(cmp);
      setHistory(hist);
      setNotes(internalList);
      setOfficers(officerList.filter((u) => u.role === 'officer' || u.role === 'admin'));
      setDepartments(deptList);
      if (cmp) {
        setSelectedDepartmentId(cmp.departmentId);
      } else {
        setError('Complaint record not found or outside your department access scope.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load complaint record.');
    } finally {
      setLoading(false);
    }
  }, [complaintId, user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const workflowForm = useForm<WorkflowUpdateInput>({
    resolver: zodResolver(workflowUpdateSchema),
    values: complaint
      ? {
          newStatus: complaint.status,
          priority: complaint.priority,
          assignedOfficerId: complaint.assignedOfficerId,
          remarks: '',
        }
      : undefined,
  });

  const noteForm = useForm<InternalNoteInput>({
    resolver: zodResolver(internalNoteSchema),
  });

  const handleResolutionFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (picked.length === 0) return;
    const validation = validateImageBatch(
      picked,
      complaint?.resolutionImageUrls.length ?? 0
    );
    if (!validation.valid) {
      setFileError(validation.error ?? 'Invalid resolution photo.');
      return;
    }
    setFileError('');
    setResolutionFiles(picked);
  };

  const onSubmitWorkflow = async (values: WorkflowUpdateInput) => {
    if (!complaint || !user) return;
    try {
      const updated = await updateComplaintWorkflow({
        complaintId: complaint.id,
        actorId: user.uid,
        actorRole: user.role,
        actorDepartmentId: user.departmentId,
        newStatus: values.newStatus,
        priority: values.priority,
        assignedOfficerId: values.assignedOfficerId || null,
        departmentId: user.role === 'admin' ? selectedDepartmentId : complaint.departmentId,
        remarks: values.remarks,
        resolutionFiles,
        existingResolutionUrls: complaint.resolutionImageUrls,
      });
      setComplaint(updated);
      setResolutionFiles([]);
      workflowForm.reset({
        newStatus: updated.status,
        priority: updated.priority,
        assignedOfficerId: updated.assignedOfficerId,
        remarks: '',
      });
      const refreshedHistory = await fetchComplaintStatusHistory(complaint.id);
      setHistory(refreshedHistory);
      showToast({
        type: 'success',
        title: 'Workflow updated',
        message: `Complaint ${updated.trackingCode} is now ${updated.status}.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Workflow update rejected',
        message: err instanceof Error ? err.message : 'Could not update complaint.',
      });
    }
  };

  const onSubmitNote = async (values: InternalNoteInput) => {
    if (!complaint || !user) return;
    try {
      const added = await addInternalNote({
        complaintId: complaint.id,
        officerId: user.uid,
        officerName: user.name,
        actorRole: user.role,
        note: values.note,
      });
      setNotes((prev) => [added, ...prev]);
      noteForm.reset({ note: '' });
      showToast({ type: 'success', title: 'Internal note recorded' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to add note',
        message: err instanceof Error ? err.message : 'Unable to save internal note.',
      });
    }
  };

  if (loading) {
    return <LoadingSkeleton rows={5} />;
  }

  if (error || !complaint || !user) {
    return (
      <div role="alert" className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-slate-900">Unable to Open Complaint</h1>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <Link
          to="/authority/complaints"
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Queue
        </Link>
      </div>
    );
  }

  const allowedTransitions = getAllowedNextStatuses(complaint.status, user.role);
  const statusChoices = Array.from(new Set([complaint.status, ...allowedTransitions]));

  return (
    <div className="space-y-6">
      <Link
        to="/authority/complaints"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Complaints Queue
      </Link>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Left: Complaint details + Internal notes */}
        <div className="space-y-6 xl:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="font-mono text-xs font-bold text-teal-700">
                  {complaint.trackingCode}
                </span>
                <h1 className="mt-1 text-xl font-bold text-navy-900">{complaint.title}</h1>
                <p className="mt-1 text-xs text-slate-500">
                  Category: {getCategoryMeta(complaint.category).label} • Filed{' '}
                  {formatDateTime(complaint.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <PriorityBadge priority={complaint.priority} />
                <StatusBadge status={complaint.status} />
              </div>
            </div>

            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {complaint.description}
            </p>

            <div className="mt-5">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                {complaint.location.address}
              </h2>
              <div className="mt-2">
                <CivicMapPicker
                  latitude={complaint.location.latitude}
                  longitude={complaint.location.longitude}
                  interactive={false}
                  heightClassName="h-56"
                />
              </div>
            </div>

            {complaint.imageUrls.length > 0 ? (
              <div className="mt-6">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Citizen Evidence Photos
                </h2>
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {complaint.imageUrls.map((url, idx) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer">
                      <img
                        src={url}
                        alt={`Citizen evidence ${idx + 1}`}
                        className="h-28 w-full rounded-xl border border-slate-200 object-cover"
                      />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}

            {complaint.resolutionImageUrls.length > 0 ? (
              <div className="mt-6">
                <h2 className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                  Uploaded Resolution Photos
                </h2>
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {complaint.resolutionImageUrls.map((url, idx) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer">
                      <img
                        src={url}
                        alt={`Resolution proof ${idx + 1}`}
                        className="h-28 w-full rounded-xl border border-emerald-200 object-cover"
                      />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Internal Notes (Staff Only) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-navy-900" aria-hidden="true" />
              <h2 className="text-base font-bold text-navy-900">
                Internal Investigation Notes (Staff Only)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Protected by Firestore rules; citizens and public tracking endpoints cannot read
              these notes.
            </p>

            <form
              onSubmit={noteForm.handleSubmit(onSubmitNote)}
              className="mt-4 flex flex-col gap-2 sm:flex-row"
              noValidate
            >
              <label htmlFor="internal-note-input" className="sr-only">
                Add internal note
              </label>
              <input
                id="internal-note-input"
                type="text"
                placeholder="Add crew dispatch detail, inspection finding, or escalation note..."
                {...noteForm.register('note')}
                className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={noteForm.formState.isSubmitting}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Add Note
              </button>
            </form>
            {noteForm.formState.errors.note ? (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {noteForm.formState.errors.note.message}
              </p>
            ) : null}

            <ul className="mt-4 space-y-2.5">
              {notes.length === 0 ? (
                <li className="text-xs text-slate-500">No internal notes recorded yet.</li>
              ) : (
                notes.map((n) => (
                  <li
                    key={n.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-bold text-slate-800">{n.officerName}</span>
                      <span>{formatDateTime(n.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-slate-700">{n.note}</p>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>

        {/* Right: Workflow Controls + Timeline */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-navy-900">Workflow Action</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Allowed transitions are validated client-side, in Cloud Functions, and by Firestore
              security rules.
            </p>

            <form
              onSubmit={workflowForm.handleSubmit(onSubmitWorkflow)}
              className="mt-4 space-y-4"
              noValidate
            >
              <div>
                <label htmlFor="wf-status" className="block text-xs font-semibold text-slate-700">
                  Target Status
                </label>
                <select
                  id="wf-status"
                  {...workflowForm.register('newStatus')}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {statusChoices.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="wf-priority" className="block text-xs font-semibold text-slate-700">
                  Priority Level
                </label>
                <select
                  id="wf-priority"
                  {...workflowForm.register('priority')}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize"
                >
                  {COMPLAINT_PRIORITIES.map((p) => (
                    <option key={p} value={p} className="capitalize">
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="wf-officer" className="block text-xs font-semibold text-slate-700">
                  Assigned Officer
                </label>
                <select
                  id="wf-officer"
                  {...workflowForm.register('assignedOfficerId')}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {officers.map((off) => (
                    <option key={off.uid} value={off.uid}>
                      {off.name} ({off.departmentId ?? 'Admin'})
                    </option>
                  ))}
                </select>
              </div>

              {user.role === 'admin' ? (
                <div>
                  <label
                    htmlFor="wf-department"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Department Routing (Admin Only)
                  </label>
                  <select
                    id="wf-department"
                    value={selectedDepartmentId}
                    onChange={(e) => setSelectedDepartmentId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div>
                <label htmlFor="wf-remarks" className="block text-xs font-semibold text-slate-700">
                  Citizen-Visible Status Remarks
                </label>
                <textarea
                  id="wf-remarks"
                  rows={3}
                  placeholder="Describe inspection findings, dispatch action, or resolution details..."
                  {...workflowForm.register('remarks')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {workflowForm.formState.errors.remarks ? (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {workflowForm.formState.errors.remarks.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="wf-resolution-upload"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Resolution Evidence Photos (JPEG/PNG/WebP, max 5 MB)
                </label>
                <label
                  htmlFor="wf-resolution-upload"
                  className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs font-medium text-slate-700 hover:border-teal-500"
                >
                  <ImagePlus className="h-4 w-4 text-teal-600" aria-hidden="true" />
                  <span>
                    {resolutionFiles.length > 0
                      ? `${resolutionFiles.length} file(s) staged`
                      : 'Attach post-repair photos'}
                  </span>
                  <input
                    id="wf-resolution-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleResolutionFiles}
                    className="sr-only"
                  />
                </label>
                {fileError ? (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {fileError}
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={workflowForm.formState.isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {workflowForm.formState.isSubmitting ? 'Saving Update...' : 'Save Workflow Update'}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="mb-4 text-base font-bold text-navy-900">Audit Timeline</h2>
            <StatusTimeline entries={history} />
          </div>
        </div>
      </div>
    </div>
  );
}
