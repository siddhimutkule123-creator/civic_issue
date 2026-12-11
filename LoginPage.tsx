import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  loginSchema,
  passwordResetSchema,
  type LoginInput,
} from '../schemas/civicSchemas';
import type { UserRole } from '../types/civic';

export function LoginPage() {
  const { login, loginAsDemoRole, requestPasswordReset, isDemoSession, firebaseReady } =
    useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [authError, setAuthError] = useState('');
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  const fromPath = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const navigateAfterLogin = (role: UserRole) => {
    if (fromPath) {
      navigate(fromPath, { replace: true });
      return;
    }
    navigate(role === 'officer' || role === 'admin' ? '/authority' : '/dashboard', {
      replace: true,
    });
  };

  const onSubmit = async (values: LoginInput) => {
    setAuthError('');
    try {
      const profile = await login(values.email, values.password);
      showToast({
        type: 'success',
        title: `Welcome back, ${profile.name}`,
      });
      navigateAfterLogin(profile.role);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed. Check your credentials.');
    }
  };

  const handleDemoLogin = async (role: UserRole) => {
    setAuthError('');
    try {
      const profile = await loginAsDemoRole(role);
      showToast({
        type: 'info',
        title: `Signed in to Demo ${role} workspace`,
      });
      navigateAfterLogin(profile.role);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to switch demo role.');
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setResetMessage('');
    const parsed = passwordResetSchema.safeParse({ email: resetEmail });
    if (!parsed.success) {
      setAuthError(parsed.error.issues[0]?.message ?? 'Enter a valid email address.');
      return;
    }
    try {
      await requestPasswordReset(parsed.data.email);
      setResetMessage(
        'If an account exists for that email, a password reset link has been dispatched.'
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to send password reset email.');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
            <LogIn className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-navy-900">Sign in to CivicConnect</h1>
            <p className="text-xs text-slate-600">
              Access your citizen reports or municipal authority queue
            </p>
          </div>
        </div>

        {!firebaseReady && !isDemoSession ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900"
          >
            Firebase environment variables are not configured yet. Follow <code>README.md</code> to
            add your project credentials to <code>.env</code>.
          </div>
        ) : null}

        {authError ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
          >
            {authError}
          </div>
        ) : null}

        {resetMessage ? (
          <div
            role="status"
            className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800"
          >
            {resetMessage}
          </div>
        ) : null}

        {!showReset ? (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                {...register('email')}
                aria-invalid={Boolean(errors.email)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              {errors.email ? (
                <p role="alert" className="mt-1 text-xs text-rose-600">
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-slate-700"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowReset(true)}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  Forgot password?
                </button>
              </div>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                {...register('password')}
                aria-invalid={Boolean(errors.password)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              {errors.password ? (
                <p role="alert" className="mt-1 text-xs text-rose-600">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-navy-800 disabled:opacity-60"
            >
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handlePasswordReset} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="reset-email" className="block text-sm font-medium text-slate-700">
                Account Email for Password Reset
              </label>
              <input
                id="reset-email"
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                placeholder="name@example.com"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Send Reset Link
              </button>
              <button
                type="button"
                onClick={() => setShowReset(false)}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back
              </button>
            </div>
          </form>
        )}

        {isDemoSession ? (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-900">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Demo Mode Quick Access (Simulated Data)</span>
            </div>
            <p className="mt-1 text-xs text-amber-800">
              Test citizen, officer, or administrator portals locally without Firebase keys:
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleDemoLogin('citizen')}
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-amber-100"
              >
                Citizen
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin('officer')}
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-amber-100"
              >
                Officer
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin('admin')}
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-amber-100"
              >
                Admin
              </button>
            </div>
          </div>
        ) : null}

        <p className="mt-6 text-center text-xs text-slate-600">
          New resident?{' '}
          <Link to="/register" className="font-semibold text-teal-700 hover:text-teal-800">
            Create a citizen account
          </Link>
        </p>
      </div>
    </div>
  );
}
