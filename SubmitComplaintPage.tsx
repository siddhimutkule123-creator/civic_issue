import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Crosshair,
  ImagePlus,
  MapPin,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { CivicMapPicker } from '../components/CivicMap';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { complaintSchema, type ComplaintFormInput } from '../schemas/civicSchemas';
import { submitComplaint } from '../services/complaintService';
import { forwardGeocode, reverseGeocode } from '../services/geocodingService';
import type { Complaint } from '../types/civic';
import {
  MAX_COMPLAINT_IMAGES,
  validateImageBatch,
} from '../utils/fileValidation';
import { COMPLAINT_CATEGORIES, getCategoryMeta } from '../utils/workflow';

const DEFAULT_LAT = Number(import.meta.env.VITE_DEFAULT_MAP_LAT || 28.6139);
const DEFAULT_LNG = Number(import.meta.env.VITE_DEFAULT_MAP_LNG || 77.209);

interface SelectedImage {
  file: File;
  previewUrl: string;
}

export function SubmitComplaintPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [fileError, setFileError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [locatingGps, setLocatingGps] = useState(false);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [submittedComplaint, setSubmittedComplaint] = useState<Complaint | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ComplaintFormInput>({
    resolver: zodResolver(complaintSchema),
    defaultValues: {
      category: 'potholes',
      title: '',
      description: '',
      latitude: DEFAULT_LAT,
      longitude: DEFAULT_LNG,
      address: '',
    },
  });

  const lat = watch('latitude');
  const lng = watch('longitude');
  const address = watch('address');
  const category = watch('category');
  const categoryMeta = getCategoryMeta(category);

  useEffect(() => {
    return () => {
      selectedImages.forEach((img) => {
        if (typeof URL.revokeObjectURL === 'function' && img.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(img.previewUrl);
        }
      });
    };
  }, [selectedImages]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      showToast({
        type: 'error',
        title: 'Geolocation unavailable',
        message: 'Your browser does not support GPS location. Click the map to place a pin.',
      });
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        setValue('latitude', nextLat, { shouldValidate: true });
        setValue('longitude', nextLng, { shouldValidate: true });
        const resolvedAddr = await reverseGeocode(nextLat, nextLng);
        setValue('address', resolvedAddr, { shouldValidate: true });
        setLocatingGps(false);
        showToast({ type: 'success', title: 'GPS location captured' });
      },
      (geoErr) => {
        setLocatingGps(false);
        showToast({
          type: 'error',
          title: 'GPS permission denied or unavailable',
          message: geoErr.message || 'Please drop a manual pin on the map.',
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleMapSelect = async (nextLat: number, nextLng: number) => {
    setValue('latitude', nextLat, { shouldValidate: true });
    setValue('longitude', nextLng, { shouldValidate: true });
    const resolved = await reverseGeocode(nextLat, nextLng);
    setValue('address', resolved, { shouldValidate: true });
  };

  const handleAddressLookup = async () => {
    if (!address || address.trim().length < 3) return;
    setSearchingAddress(true);
    const result = await forwardGeocode(address);
    setSearchingAddress(false);
    if (!result) {
      showToast({
        type: 'info',
        title: 'Address not found on OpenStreetMap',
        message: 'You can still place the pin manually on the map.',
      });
      return;
    }
    setValue('latitude', Number(result.latitude.toFixed(6)), { shouldValidate: true });
    setValue('longitude', Number(result.longitude.toFixed(6)), { shouldValidate: true });
    setValue('address', result.address, { shouldValidate: true });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (fileList.length === 0) return;

    const validation = validateImageBatch(fileList, selectedImages.length);
    if (!validation.valid) {
      setFileError(validation.error ?? 'Invalid file selection.');
      return;
    }

    setFileError('');
    const next = fileList.map((file) => ({
      file,
      previewUrl: typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '',
    }));
    setSelectedImages((prev) => [...prev, ...next]);
  };

  const removeImage = (index: number) => {
    setSelectedImages((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const onSubmit = async (values: ComplaintFormInput) => {
    if (!user || isSubmitting) return;
    setSubmitError('');
    try {
      const created = await submitComplaint({
        citizenId: user.uid,
        category: values.category,
        title: values.title,
        description: values.description,
        latitude: values.latitude,
        longitude: values.longitude,
        address: values.address,
        files: selectedImages.map((item) => item.file),
      });
      setSubmittedComplaint(created);
      showToast({
        type: 'success',
        title: 'Complaint submitted',
        message: `Tracking ID: ${created.trackingCode}`,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to submit complaint. Please try again.'
      );
    }
  };

  if (submittedComplaint) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-navy-900">Complaint Registered Successfully</h1>
              <p className="text-xs text-slate-600">
                Routed to {submittedComplaint.departmentName ?? categoryMeta.defaultDepartmentName}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Unique Tracking Identifier
            </p>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-2xl font-extrabold text-navy-900">
                {submittedComplaint.trackingCode}
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(submittedComplaint.trackingCode);
                  showToast({ type: 'info', title: 'Tracking ID copied to clipboard' });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy ID
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              Internal Reference ID: <code className="font-mono">{submittedComplaint.id}</code>
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={`/complaints/${submittedComplaint.id}`}
              className="rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
            >
              View Complaint Details
            </Link>
            <Link
              to={`/track/${encodeURIComponent(submittedComplaint.trackingCode)}`}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Open Public Tracker
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmittedComplaint(null);
                setSelectedImages([]);
                reset();
              }}
              className="rounded-xl border border-teal-600/30 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-900 hover:bg-teal-100"
            >
              Submit Another Issue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-navy-900">Report a Civic Issue</h1>
        <p className="mt-1 text-sm text-slate-600">
          Provide accurate location details and clear photos to help municipal crews respond fast.
        </p>
      </div>

      {submitError ? (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800"
        >
          {submitError}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
        noValidate
      >
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="cmp-category" className="block text-sm font-semibold text-slate-800">
              Issue Category
            </label>
            <select
              id="cmp-category"
              {...register('category')}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              {COMPLAINT_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              Assigned Department: <span className="font-medium">{categoryMeta.defaultDepartmentName}</span>{' '}
              ({categoryMeta.slaDays}-day SLA)
            </p>
          </div>

          <div>
            <label htmlFor="cmp-title" className="block text-sm font-semibold text-slate-800">
              Short Issue Title
            </label>
            <input
              id="cmp-title"
              type="text"
              placeholder="e.g. Collapsed manhole cover near Main Market"
              {...register('title')}
              aria-invalid={Boolean(errors.title)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
            {errors.title ? (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.title.message}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="cmp-description" className="block text-sm font-semibold text-slate-800">
            Detailed Description
          </label>
          <textarea
            id="cmp-description"
            rows={4}
            placeholder="Describe the severity, nearby landmarks, and any immediate public safety hazards..."
            {...register('description')}
            aria-invalid={Boolean(errors.description)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
          />
          {errors.description ? (
            <p role="alert" className="mt-1 text-xs text-rose-600">
              {errors.description.message}
            </p>
          ) : null}
        </div>

        {/* Location Section */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
                <MapPin className="h-4 w-4 text-teal-600" aria-hidden="true" />
                Location &amp; Map Pin
              </h2>
              <p className="text-xs text-slate-600">
                Use GPS, search an address, or click/drag the pin directly on the map.
              </p>
            </div>
            <button
              type="button"
              onClick={handleUseGps}
              disabled={locatingGps}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600/30 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-60"
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              {locatingGps ? 'Detecting GPS...' : 'Use Current GPS Location'}
            </button>
          </div>

          <div>
            <label htmlFor="cmp-address" className="block text-xs font-semibold text-slate-700">
              Street Address / Landmark
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="cmp-address"
                type="text"
                placeholder="Enter street name, sector, or nearest landmark"
                {...register('address')}
                aria-invalid={Boolean(errors.address)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddressLookup}
                disabled={searchingAddress}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                {searchingAddress ? 'Finding...' : 'Pin Address'}
              </button>
            </div>
            {errors.address ? (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.address.message}
              </p>
            ) : null}
          </div>

          <CivicMapPicker
            latitude={lat}
            longitude={lng}
            onSelectLocation={(nextLat, nextLng) => {
              void handleMapSelect(nextLat, nextLng);
            }}
            ariaLabel="Interactive map to pin civic complaint location"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="cmp-lat" className="block text-xs font-medium text-slate-600">
                Latitude
              </label>
              <input
                id="cmp-lat"
                type="number"
                step="any"
                {...register('latitude', { valueAsNumber: true })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs"
              />
              {errors.latitude ? (
                <p role="alert" className="mt-1 text-xs text-rose-600">
                  {errors.latitude.message}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor="cmp-lng" className="block text-xs font-medium text-slate-600">
                Longitude
              </label>
              <input
                id="cmp-lng"
                type="number"
                step="any"
                {...register('longitude', { valueAsNumber: true })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs"
              />
              {errors.longitude ? (
                <p role="alert" className="mt-1 text-xs text-rose-600">
                  {errors.longitude.message}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        {/* Image Upload Section */}
        <div>
          <label htmlFor="cmp-images" className="block text-sm font-semibold text-slate-800">
            Photographic Evidence (Optional, up to {MAX_COMPLAINT_IMAGES} images)
          </label>
          <p className="mt-0.5 text-xs text-slate-500">
            Accepted formats: JPEG, PNG, WebP. Maximum 5 MB per image.
          </p>

          <div className="mt-2">
            <label
              htmlFor="cmp-images"
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition hover:border-teal-500 hover:bg-teal-50/40"
            >
              <ImagePlus className="h-6 w-6 text-navy-800" aria-hidden="true" />
              <span className="mt-2 text-xs font-semibold text-slate-700">
                Click to choose photos from your device
              </span>
              <input
                id="cmp-images"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          {fileError ? (
            <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
              {fileError}
            </p>
          ) : null}

          {selectedImages.length > 0 ? (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {selectedImages.map((img, index) => (
                <li
                  key={`${img.file.name}-${index}`}
                  className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                >
                  <img
                    src={img.previewUrl}
                    alt={`Uploaded civic issue evidence ${index + 1}: ${img.file.name}`}
                    className="h-28 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    aria-label={`Remove ${img.file.name}`}
                    className="absolute top-1.5 right-1.5 rounded-full bg-slate-900/80 p-1 text-white hover:bg-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-5">
          <Link
            to="/dashboard"
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-navy-800 disabled:opacity-60"
          >
            <Send className="h-4 w-4 text-teal-400" aria-hidden="true" />
            {isSubmitting ? 'Submitting Report...' : 'Submit Complaint'}
          </button>
        </div>
      </form>
    </div>
  );
}
