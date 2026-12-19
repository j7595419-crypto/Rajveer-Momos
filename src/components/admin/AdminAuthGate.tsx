import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { IMAGES, StoreSettings, sanitizeImageUrl } from '../../data/restaurantData';

export interface AdminUserSession {
  id: string;
  username: string;
  email: string;
  role: 'super_admin' | 'editor';
}

interface AdminAuthGateProps {
  mode: 'env' | 'claimed' | 'unclaimed';
  emailConfigured: boolean;
  initialView?: 'login' | 'forgot' | 'reset';
  resetToken?: string;
  loading: boolean;
  settings: StoreSettings;
  onAuthenticated: (token: string, user: AdminUserSession, mode: 'env' | 'claimed') => void;
  onNavigateAuthView: (view: 'login' | 'forgot' | 'reset') => void;
  onBackToSite: () => void;
}

export function AdminAuthGate({
  mode,
  emailConfigured,
  initialView = 'login',
  resetToken = '',
  loading,
  settings,
  onAuthenticated,
  onNavigateAuthView,
  onBackToSite,
}: AdminAuthGateProps) {
  const [view, setView] = useState<'login' | 'forgot' | 'reset'>(initialView);

  // Setup state
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Reset password state
  const [tokenChecking, setTokenChecking] = useState(false);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenEmailMasked, setTokenEmailMasked] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  useEffect(() => {
    if (view !== 'reset') return;
    if (!resetToken) {
      setTokenValid(false);
      return;
    }
    let cancelled = false;
    setTokenChecking(true);
    setError('');
    fetch(`/api/admin/verify-reset-token?token=${encodeURIComponent(resetToken)}`)
      .then((res) => res.json())
      .then((data: { valid?: boolean; emailMasked?: string }) => {
        if (cancelled) return;
        setTokenValid(Boolean(data.valid));
        setTokenEmailMasked(data.emailMasked || '');
      })
      .catch(() => {
        if (!cancelled) setTokenValid(false);
      })
      .finally(() => {
        if (!cancelled) setTokenChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [view, resetToken]);

  const switchView = (next: 'login' | 'forgot' | 'reset') => {
    setError('');
    setInfoMessage('');
    setResetSuccess(false);
    setView(next);
    onNavigateAuthView(next);
  };

  const handleInitialSetup = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = setupEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError('Please enter a valid admin email address.');
      return;
    }
    if (setupPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (setupPassword !== setupConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'RajbirAdmin',
        },
        body: JSON.stringify({
          username: setupName.trim() || 'Admin',
          email: cleanEmail,
          password: setupPassword,
          rememberMe,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        mode?: 'claimed';
        user?: AdminUserSession;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Could not complete initial admin setup.');
        return;
      }
      onAuthenticated(data.token, data.user, 'claimed');
    } catch {
      setError('Network error while creating admin account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError('Invalid Email or Password');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'RajbirAdmin',
        },
        body: JSON.stringify({
          email: cleanEmail,
          password,
          rememberMe,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        mode?: 'env' | 'claimed';
        user?: AdminUserSession;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Invalid Email or Password');
        return;
      }
      onAuthenticated(data.token, data.user, data.mode || 'claimed');
    } catch {
      setError('Network error during login. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError('Please enter your registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'RajbirAdmin',
        },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not send password reset link.');
        return;
      }
      setInfoMessage(
        data.message || 'If that email is registered, a password reset link has been sent to your inbox.'
      );
    } catch {
      setError('Network error requesting password reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'RajbirAdmin',
        },
        body: JSON.stringify({
          token: resetToken,
          newPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not reset password.');
        return;
      }
      setResetSuccess(true);
      setNewPassword('');
      setConfirmNewPassword('');
      setInfoMessage(data.message || 'Password reset successfully. You can now log in.');
    } catch {
      setError('Network error updating password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0D] relative overflow-hidden flex flex-col justify-center items-center px-4 py-10 sm:py-14">
      {/* Subtle Golden & Red Ambient Restaurant Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-40 w-96 h-96 rounded-full bg-[#DC2626]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-[#FACC15]/10 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Top Logo & Brand Heading */}
        <div className="text-center space-y-3">
          <div className="inline-flex p-2.5 rounded-2xl bg-[#16161A] border border-[#FACC15]/30 shadow-xl">
            <img
              src={sanitizeImageUrl(settings.logoUrl, IMAGES.logoChef)}
              alt={`${settings.businessName} Logo`}
              referrerPolicy="no-referrer"
              className="w-20 h-20 object-contain"
            />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#FACC15]">
              {settings.businessName}
            </p>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-white">
              Welcome to Admin Panel
            </h1>
            <p className="text-sm text-neutral-400">
              {mode === 'unclaimed'
                ? 'Configure Your Initial Admin Account'
                : view === 'forgot'
                ? 'Recover Access to Your Account'
                : view === 'reset'
                ? 'Set a Strong New Admin Password'
                : 'Login to Manage Your Website'}
            </p>
          </div>
        </div>

        {/* Auth Card (Black Theme, Golden Highlights, White Input Fields, Red Button) */}
        <div className="bg-[#141418] rounded-2xl border border-[#FACC15]/25 p-6 sm:p-8 shadow-2xl shadow-black/60">
          {loading ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-7 h-7 border-2 border-[#FACC15] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-neutral-300">Checking admin session...</p>
            </div>
          ) : mode === 'unclaimed' && view !== 'reset' ? (
            <form onSubmit={handleInitialSetup} className="space-y-4">
              <div className="rounded-xl bg-[#FACC15]/10 border border-[#FACC15]/30 p-3.5 text-xs text-[#FACC15] flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong>First-Time Setup:</strong> Choose your Admin Email and Password to lock
                  and protect your dashboard. Passwords are encrypted securely on the server.
                </p>
              </div>

              <div>
                <label
                  htmlFor="setup-name"
                  className="block text-xs font-semibold text-[#FACC15] mb-1.5"
                >
                  Admin Name (Optional)
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="setup-name"
                    type="text"
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    placeholder="e.g. Rajbir Owner"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white text-[#141416] placeholder:text-neutral-400 border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="setup-email"
                  className="block text-xs font-semibold text-[#FACC15] mb-1.5"
                >
                  Admin Email Address
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="setup-email"
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    placeholder="Enter your admin email"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white text-[#141416] placeholder:text-neutral-400 border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="setup-password"
                  className="block text-xs font-semibold text-[#FACC15] mb-1.5"
                >
                  Create Admin Password
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="setup-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white text-[#141416] placeholder:text-neutral-400 border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-[#141416] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="setup-confirm-password"
                  className="block text-xs font-semibold text-[#FACC15] mb-1.5"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="setup-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={setupConfirmPassword}
                    onChange={(e) => setSetupConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white text-[#141416] placeholder:text-neutral-400 border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#FACC15]"
                />
                <span>Remember me on this device</span>
              </label>

              {error && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-red-300 bg-red-950/60 border border-red-500/40 rounded-lg px-3 py-2"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 min-h-[46px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer shadow-lg shadow-red-950/40"
              >
                {submitting ? 'Setting Up Account...' : 'Create Admin Account & Open Dashboard'}
              </button>
            </form>
          ) : view === 'forgot' ? (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15]">
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>Password Recovery</span>
                </div>
                <p className="text-xs text-neutral-300 leading-relaxed">
                  Enter your registered admin email address and we will send you a secure,
                  single-use password reset link valid for 15 minutes.
                </p>
              </div>

              {mode === 'env' ? (
                <div className="rounded-xl bg-amber-950/50 border border-[#FACC15]/40 p-3.5 text-xs text-[#FACC15] flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">
                    Your login is currently controlled by the{' '}
                    <code className="font-mono bg-black/40 px-1 rounded">ADMIN_PASSWORD</code>{' '}
                    server secret. Update it directly in the AI Studio <strong>Secrets</strong>{' '}
                    panel to change your password.
                  </p>
                </div>
              ) : !emailConfigured ? (
                <div className="rounded-xl bg-amber-950/50 border border-[#FACC15]/40 p-3.5 text-xs text-[#FACC15] flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">
                    To send reset links by email, configure{' '}
                    <code className="font-mono bg-black/40 px-1 rounded">SMTP_USER</code> &amp;{' '}
                    <code className="font-mono bg-black/40 px-1 rounded">SMTP_PASS</code> (Gmail App
                    Password) or{' '}
                    <code className="font-mono bg-black/40 px-1 rounded">RESEND_API_KEY</code> in
                    Secrets.
                  </p>
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-xs font-semibold text-[#FACC15] mb-1.5"
                >
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white text-[#141416] placeholder:text-neutral-400 border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-red-300 bg-red-950/60 border border-red-500/40 rounded-lg px-3 py-2"
                >
                  {error}
                </p>
              )}

              {infoMessage && (
                <div className="text-xs font-medium text-emerald-200 bg-emerald-950/60 border border-emerald-500/40 rounded-lg p-3 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  <span>{infoMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || mode === 'env' || !emailConfigured}
                className="w-full py-3 min-h-[46px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm transition-colors cursor-pointer"
              >
                {submitting ? 'Sending Reset Link...' : 'Send Password Reset Link'}
              </button>

              <button
                type="button"
                onClick={() => switchView('login')}
                className="w-full text-xs font-semibold text-[#FACC15] hover:underline cursor-pointer pt-1"
              >
                ← Back to Admin Login
              </button>
            </form>
          ) : view === 'reset' ? (
            <div className="space-y-4">
              {tokenChecking ? (
                <div className="py-8 text-center space-y-2">
                  <div className="w-6 h-6 border-2 border-[#FACC15] border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs text-neutral-300">Verifying your secure reset link...</p>
                </div>
              ) : resetSuccess ? (
                <div className="space-y-4 text-center py-2">
                  <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" aria-hidden="true" />
                  <div className="space-y-1">
                    <h2 className="font-display font-bold text-lg text-white">
                      Password Reset Complete
                    </h2>
                    <p className="text-xs text-neutral-300 leading-relaxed">{infoMessage}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchView('login')}
                    className="w-full py-3 min-h-[46px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-sm cursor-pointer"
                  >
                    Go to Admin Login
                  </button>
                </div>
              ) : !tokenValid ? (
                <div className="space-y-4 text-center py-2">
                  <AlertTriangle className="w-10 h-10 text-[#FACC15] mx-auto" aria-hidden="true" />
                  <div className="space-y-1">
                    <h2 className="font-display font-bold text-lg text-white">
                      Invalid or Expired Reset Link
                    </h2>
                    <p className="text-xs text-neutral-400 leading-relaxed">
                      This password reset link may have expired (links stay valid for 15 minutes) or
                      was already used. Please request a fresh link.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchView('forgot')}
                    className="w-full py-3 min-h-[46px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-sm cursor-pointer"
                  >
                    Request New Reset Link
                  </button>
                  <button
                    type="button"
                    onClick={() => switchView('login')}
                    className="w-full text-xs font-semibold text-[#FACC15] hover:underline cursor-pointer"
                  >
                    ← Back to Admin Login
                  </button>
                </div>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15]">
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Verified Reset Link</span>
                    </div>
                    {tokenEmailMasked && (
                      <p className="text-xs text-neutral-300">
                        Account: <span className="font-mono text-white">{tokenEmailMasked}</span>
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reset-new-password"
                      className="block text-xs font-semibold text-[#FACC15] mb-1.5"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        id="reset-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoFocus
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white text-[#141416] placeholder:text-neutral-400 border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-[#141416] cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reset-confirm-password"
                      className="block text-xs font-semibold text-[#FACC15] mb-1.5"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        id="reset-confirm-password"
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white text-[#141416] placeholder:text-neutral-400 border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                      />
                    </div>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-red-300 bg-red-950/60 border border-red-500/40 rounded-lg px-3 py-2"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 min-h-[46px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white font-bold text-sm cursor-pointer"
                  >
                    {submitting ? 'Saving Password...' : 'Save New Password'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-login-email"
                  className="block text-xs font-semibold text-[#FACC15] mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-login-email"
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your admin email"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white text-[#141416] placeholder:text-neutral-400 border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-login-password"
                  className="block text-xs font-semibold text-[#FACC15] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white text-[#141416] placeholder:text-neutral-400 border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-[#141416] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#FACC15]"
                  />
                  <span>Remember Me</span>
                </label>
                <button
                  type="button"
                  onClick={() => switchView('forgot')}
                  className="text-xs font-semibold text-[#FACC15] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-red-300 bg-red-950/60 border border-red-500/40 rounded-lg px-3 py-2 text-center"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 min-h-[46px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer shadow-lg shadow-red-950/40"
              >
                {submitting ? 'Signing In...' : 'Login'}
              </button>
            </form>
          )}
        </div>

        <div className="text-center">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-400 hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to {settings.businessName} Website</span>
          </button>
        </div>
      </div>
    </div>
  );
}
