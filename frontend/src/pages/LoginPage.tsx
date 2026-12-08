import { Eye, EyeOff, LogIn, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface LoginPageProps {
  redirectNotice?: string | null;
  onSuccess: () => void;
}

type AuthTab = 'signin' | 'signup';

interface AuthErrors {
  fullName?: string;
  email?: string;
  password?: string;
  submit?: string;
}

export function LoginPage({ redirectNotice, onSuccess }: LoginPageProps) {
  const { login, register } = useAuth();
  const [activeTab, setActiveTab] = useState<AuthTab>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [campusId, setCampusId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<AuthErrors>({});
  const [isBusy, setIsBusy] = useState(false);

  const validate = (): AuthErrors => {
    const next: AuthErrors = {};
    if (activeTab === 'signup' && fullName.trim().length < 2) {
      next.fullName = 'Please enter your full name (at least 2 characters).';
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      next.email = 'Please enter a valid campus email address.';
    }
    if (activeTab === 'signup' && password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    } else if (activeTab === 'signin' && password.length === 0) {
      next.password = 'Please enter your password.';
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsBusy(true);
    try {
      if (activeTab === 'signin') {
        await login({ email: email.trim(), password });
      } else {
        await register({
          full_name: fullName.trim(),
          email: email.trim(),
          campus_id: campusId.trim() || undefined,
          password,
        });
      }
      onSuccess();
    } catch (err) {
      setErrors({
        submit: err instanceof ApiError ? err.message : 'Authentication failed. Please try again.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDemoLogin = async () => {
    setErrors({});
    setIsBusy(true);
    try {
      await login({
        email: 'maheedhar@campus.edu',
        password: 'CampusDemo@2026',
      });
      onSuccess();
    } catch (err) {
      setErrors({
        submit: err instanceof ApiError ? err.message : 'Demo login unavailable.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-[calc(100vh-140px)] w-full max-w-full items-center justify-center overflow-hidden bg-slate-50 px-4 py-10 sm:px-6 lg:px-8 dark:bg-slate-950">
      <div aria-hidden="true" className="bg-campus-grid pointer-events-none absolute inset-0 opacity-70" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-10 h-72 w-72 rounded-full bg-blue-500/15 blur-3xl dark:bg-blue-500/20"
      />

      <div className="relative w-full max-w-md rounded-2xl border border-slate-200/90 bg-white/95 p-6 shadow-xl backdrop-blur-md sm:p-8 dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm dark:bg-blue-600">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              {activeTab === 'signin' ? 'Sign In to FindGuard' : 'Create Campus Account'}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Report items, verify ownership, and receive pickup codes securely.
            </p>
          </div>
        </div>

        {redirectNotice && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950 dark:border-amber-700 dark:bg-amber-950/80 dark:text-amber-200"
          >
            {redirectNotice}
          </div>
        )}

        {/* 1-Click Demo Student Login */}
        <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 dark:border-blue-800 dark:bg-blue-950/40">
          <p className="text-xs font-medium text-blue-950 dark:text-blue-100">
            Reviewing the platform? Sign in instantly with the seeded demo student account:
          </p>
          <button
            type="button"
            onClick={() => {
              void handleDemoLogin();
            }}
            disabled={isBusy}
            className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{isBusy ? 'Signing in...' : '1-Click Demo Student Login'}</span>
          </button>
        </div>

        {/* Sign In / Create Account Tabs */}
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950"
        >
          <button
            type="button"
            role="tab"
            id="tab-signin"
            aria-selected={activeTab === 'signin'}
            onClick={() => {
              setActiveTab('signin');
              setErrors({});
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'signin'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-signup"
            aria-selected={activeTab === 'signup'}
            onClick={() => {
              setActiveTab('signup');
              setErrors({});
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'signup'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Create Account</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {activeTab === 'signup' && (
            <>
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Full Name
                </label>
                <input
                  id="auth-full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={errors.fullName ? 'error-auth-name' : undefined}
                  placeholder="e.g., Maheedhar A."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
                />
                {errors.fullName && (
                  <p id="error-auth-name" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="auth-campus-id"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Campus ID (Optional)
                </label>
                <input
                  id="auth-campus-id"
                  type="text"
                  value={campusId}
                  onChange={(e) => setCampusId(e.target.value)}
                  placeholder="e.g., STU-2026-041"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
                />
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              Campus Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'error-auth-email' : undefined}
              placeholder="you@campus.edu"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            {errors.email && (
              <p id="error-auth-email" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              Password
            </label>
            <div className="relative mt-1">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={activeTab === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'error-auth-password' : undefined}
                placeholder={activeTab === 'signup' ? 'Minimum 8 characters' : 'Enter your password'}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.password && (
              <p id="error-auth-password" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                {errors.password}
              </p>
            )}
          </div>

          {errors.submit && (
            <div
              role="alert"
              className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-200"
            >
              {errors.submit}
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            {activeTab === 'signin' ? (
              <>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>{isBusy ? 'Signing in...' : 'Sign In'}</span>
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>{isBusy ? 'Creating account...' : 'Create Account'}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

