import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { registerSchema, type RegisterInput } from '../schemas/civicSchemas';

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterInput) => {
    setErrorMsg('');
    try {
      await registerAccount({
        name: values.name,
        email: values.email,
        phone: values.phone,
        password: values.password,
      });
      showToast({
        type: 'success',
        title: 'Account created',
        message: 'Check your inbox to verify your email address.',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete registration.');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-navy-900">Citizen Registration</h1>
            <p className="text-xs text-slate-600">
              Create your CivicConnect account to submit and track complaints
            </p>
          </div>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
          >
            {errorMsg}
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              {...register('name')}
              aria-invalid={Boolean(errors.name)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
            {errors.name ? (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.name.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              {...register('email')}
              aria-invalid={Boolean(errors.email)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
            {errors.email ? (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-700">
              Phone Number
            </label>
            <input
              id="reg-phone"
              type="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              {...register('phone')}
              aria-invalid={Boolean(errors.phone)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
            {errors.phone ? (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.phone.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              {...register('password')}
              aria-invalid={Boolean(errors.password)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Minimum 8 characters with at least one uppercase letter and one number.
            </p>
            {errors.password ? (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="reg-confirm-password"
              className="block text-sm font-medium text-slate-700"
            >
              Confirm Password
            </label>
            <input
              id="reg-confirm-password"
              type="password"
              autoComplete="new-password"
              {...register('confirmPassword')}
              aria-invalid={Boolean(errors.confirmPassword)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
            {errors.confirmPassword ? (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.confirmPassword.message}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-navy-800 disabled:opacity-60"
          >
            {isSubmitting ? 'Creating account...' : 'Create Citizen Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-800">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
