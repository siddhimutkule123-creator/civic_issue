import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Calendar, ExternalLink, MapPin } from 'lucide-react';
import { CivicMapPicker } from '../components/CivicMap';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { StatusTimeline } from '../components/StatusTimeline';
import {
  fetchComplaintById,
  fetchComplaintStatusHistory,
} from '../services/complaintService';
import type { Complaint, StatusHistoryEntry } from '../types/civic';
import { formatDateTime, getCategoryMeta } from '../utils/workflow';

export function ComplaintDetailPage() {
  const { complaintId } = useParams<{ complaintId: string }>();
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!complaintId) return;
    let active = true;
    setLoading(true);
    Promise.all([
      fetchComplaintById(complaintId),
      fetchComplaintStatusHistory(complaintId),
    ])
      .then(([cmp, hist]) => {
        if (!active) return;
        setComplaint(cmp);
        setHistory(hist);
        if (!cmp) setError('Complaint record was not found or you do not have access.');
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load complaint details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [complaintId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error || !complaint) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div role="alert" className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
          <h1 className="text-lg font-bold text-slate-900">Unable to View Complaint</h1>
          <p className="mt-2 text-sm text-slate-600">{error || 'Complaint not found.'}</p>
          <Link
            to="/complaints"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to History
          </Link>
        </div>
      </div>
    );
  }

  const categoryMeta = getCategoryMeta(complaint.category);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/complaints"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to History
        </Link>
        <Link
          to={`/track/${encodeURIComponent(complaint.trackingCode)}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
        >
          Public Tracking Link
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <span className="font-mono text-xs font-bold text-teal-700">
              {complaint.trackingCode}
            </span>
            <h1 className="mt-1 text-2xl font-bold text-navy-900">{complaint.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {complaint.departmentName ?? categoryMeta.defaultDepartmentName}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Submitted {formatDateTime(complaint.createdAt)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <PriorityBadge priority={complaint.priority} />
            <StatusBadge status={complaint.status} />
          </div>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Issue Description
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                {complaint.description}
              </p>
            </div>

            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-slate-500">
                <MapPin className="h-4 w-4 text-teal-600" aria-hidden="true" />
                Reported Location
              </h2>
              <p className="mt-1 text-sm text-slate-700">{complaint.location.address}</p>
              <p className="mt-0.5 font-mono text-xs text-slate-500">
                {complaint.location.latitude.toFixed(5)}, {complaint.location.longitude.toFixed(5)}
              </p>
              <div className="mt-3">
                <CivicMapPicker
                  latitude={complaint.location.latitude}
                  longitude={complaint.location.longitude}
                  interactive={false}
                  heightClassName="h-56"
                  ariaLabel="Complaint pin location map"
                />
              </div>
            </div>

            {complaint.imageUrls.length > 0 ? (
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                  Citizen Submitted Photos
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {complaint.imageUrls.map((url, idx) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="overflow-hidden rounded-xl border border-slate-200"
                    >
                      <img
                        src={url}
                        alt={`Submitted civic issue evidence ${idx + 1}`}
                        className="h-44 w-full object-cover"
                      />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}

            {complaint.resolutionImageUrls.length > 0 ? (
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-700">
                  Municipal Resolution Evidence
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {complaint.resolutionImageUrls.map((url, idx) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="overflow-hidden rounded-xl border border-emerald-200"
                    >
                      <img
                        src={url}
                        alt={`Municipal resolution evidence ${idx + 1}`}
                        className="h-44 w-full object-cover"
                      />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div>
            <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">
              Authorized Status Timeline
            </h2>
            <StatusTimeline entries={history} />
          </div>
        </div>
      </div>
    </div>
  );
}
