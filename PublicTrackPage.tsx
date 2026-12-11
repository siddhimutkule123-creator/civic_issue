import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Building2, MapPin, Search, ShieldCheck } from 'lucide-react';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { StatusBadge } from '../components/StatusBadge';
import { StatusTimeline } from '../components/StatusTimeline';
import { trackingLookupSchema } from '../schemas/civicSchemas';
import { fetchPublicTrackingByCode } from '../services/complaintService';
import type { PublicTrackingRecord } from '../types/civic';
import { formatDateTime, getCategoryMeta } from '../utils/workflow';

export function PublicTrackPage() {
  const { trackingCode } = useParams<{ trackingCode?: string }>();
  const navigate = useNavigate();
  const [inputCode, setInputCode] = useState(trackingCode ?? '');
  const [record, setRecord] = useState<PublicTrackingRecord | null>(null);
  const [loading, setLoading] = useState(Boolean(trackingCode));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!trackingCode) {
      setRecord(null);
      setLoading(false);
      return;
    }
    setInputCode(trackingCode);
    let active = true;
    setLoading(true);
    setError('');
    fetchPublicTrackingByCode(trackingCode)
      .then((res) => {
        if (!active) return;
        setRecord(res);
        if (!res) {
          setError('No civic complaint matched that tracking identifier.');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to fetch public tracking details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [trackingCode]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = trackingLookupSchema.safeParse({ trackingCode: inputCode });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid tracking ID.');
      return;
    }
    setError('');
    navigate(`/track/${encodeURIComponent(parsed.data.trackingCode.toUpperCase())}`);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-teal-700">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>Privacy-Safe Public Complaint Tracker</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-navy-900">Track Complaint Progress</h1>
        <p className="mt-1 text-sm text-slate-600">
          Public lookups require your unique non-guessable tracking ID and expose only approved
          department status updates. Citizen contact details and internal notes remain private.
        </p>

        <form onSubmit={handleLookup} className="mt-5 flex flex-col gap-2 sm:flex-row" noValidate>
          <label htmlFor="public-track-input" className="sr-only">
            Tracking ID
          </label>
          <input
            id="public-track-input"
            type="text"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            placeholder="CC-XXXX-XXXX-XXXX"
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 font-mono text-sm uppercase focus:border-teal-600 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Look Up Status
          </button>
        </form>

        {error ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            {error}
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className="mt-6">
          <LoadingSkeleton rows={3} />
        </div>
      ) : record ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <span className="font-mono text-xs font-bold text-teal-700">
                {record.trackingCode}
              </span>
              <h2 className="mt-1 text-xl font-bold text-navy-900">{record.title}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>{getCategoryMeta(record.category).label}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {record.departmentName}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {record.areaLabel}
                </span>
              </div>
            </div>
            <StatusBadge status={record.status} />
          </div>

          <div className="mt-4 grid gap-3 text-xs text-slate-600 sm:grid-cols-3">
            <div>
              <span className="font-semibold text-slate-800">Submitted:</span>{' '}
              {formatDateTime(record.createdAt)}
            </div>
            <div>
              <span className="font-semibold text-slate-800">Last Updated:</span>{' '}
              {formatDateTime(record.updatedAt)}
            </div>
            <div>
              <span className="font-semibold text-slate-800">Resolved:</span>{' '}
              {formatDateTime(record.resolvedAt)}
            </div>
          </div>

          <div className="mt-6">
            <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">
              Public Status Timeline
            </h3>
            <StatusTimeline entries={record.timeline} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
