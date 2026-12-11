import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, MailCheck, Shield, UserCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { profileSchema, type ProfileInput } from '../schemas/civicSchemas';
import { formatDateTime } from '../utils/workflow';

export function ProfilePage() {
  const {
    user,
    emailVerified,
    firebaseReady,
    updateOwnProfile,
    sendVerificationEmail,
    requestPasswordReset,
  } = useAuth();
  const { showToast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    values: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
    },
  });

  if (!user) return null;

  const onSubmit = async (values: ProfileInput) => {
    try {
      await updateOwnProfile(values);
      showToast({ type: 'success', title: 'Profile updated' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        message: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    }
  };

  const handlePasswordReset = async () => {
    try {
      await requestPasswordReset(user.email);
      showToast({
        type: 'success',
        title: 'Password reset email sent',
        message: `Instructions sent to ${user.email}.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Reset failed',
        message: err instanceof Error ? err.message : 'Could not send reset email.',
      });
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
            <UserCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-navy-900">Account &amp; Profile Settings</h1>
            <p className="text-xs text-slate-600">{user.email}</p>
          </div>
        </div>

        <dl className="mt-5 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3">
          <div>
            <dt className="font-semibold text-slate-500">Assigned Role</dt>
            <dd className="mt-1 flex items-center gap-1 font-bold capitalize text-navy-900">
              <Shield className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
              {user.role}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Account Status</dt>
            <dd className="mt-1 font-bold capitalize text-emerald-700">{user.accountStatus}</dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Member Since</dt>
            <dd className="mt-1 font-medium text-slate-800">{formatDateTime(user.createdAt)}</dd>
          </div>
        </dl>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="profile-name" className="block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              {...register('name')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
            {errors.name ? (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.name.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="profile-phone" className="block text-sm font-medium text-slate-700">
              Contact Phone
            </label>
            <input
              id="profile-phone"
              type="tel"
              {...register('phone')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
            {errors.phone ? (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.phone.message}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
          >
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
          <div className="flex items-center gap-2 text-xs">
            <MailCheck
              className={`h-4 w-4 ${emailVerified ? 'text-emerald-600' : 'text-amber-600'}`}
              aria-hidden="true"
            />
            <span className="font-medium text-slate-700">
              Email Verification: {emailVerified ? 'Verified' : 'Pending'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {firebaseReady && !emailVerified ? (
              <button
                type="button"
                onClick={() => void sendVerificationEmail()}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Resend Verification Email
              </button>
            ) : null}
            <button
              type="button"
              onClick={handlePasswordReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              Send Password Reset Email
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
