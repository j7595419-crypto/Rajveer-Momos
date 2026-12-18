import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { IMAGES, StoreSettings, sanitizeImageUrl } from '../../data/restaurantData';

export interface AdminUserSession {
  id: string;
  username: string;
  email: string;
  role: 'super_admin' | 'editor';
}

interface AdminAuthGateProps {
  emailConfigured: boolean;
  ownerEmailMasked: string;
  loading: boolean;
  settings: StoreSettings;
  onAuthenticated: (token: string, user: AdminUserSession) => void;
  onBackToSite: () => void;
}

export function AdminAuthGate({
  emailConfigured,
  ownerEmailMasked,
  loading,
  settings,
  onAuthenticated,
  onBackToSite,
}: AdminAuthGateProps) {
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [identifier, setIdentifier] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [maskedRecipient, setMaskedRecipient] = useState(ownerEmailMasked);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  useEffect(() => {
    setMaskedRecipient(ownerEmailMasked);
  }, [ownerEmailMasked]);

  useEffect(() => {
    if (step !== 'verify' || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft]);

  const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const requestPassword = async () => {
    setError('');
    setInfoMessage('');

    const cleanId = identifier.trim();
    if (!cleanId) {
      setError('Enter the authorized owner email or approved User ID.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/request-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleanId }),
      });
      const data = (await res.json()) as {
        challengeId?: string;
        expiresInSeconds?: number;
        maskedRecipient?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeId) {
        setError(data.error || 'Unable to generate login password.');
        return;
      }

      setChallengeId(data.challengeId);
      if (data.maskedRecipient) setMaskedRecipient(data.maskedRecipient);
      setSecondsLeft(data.expiresInSeconds || 600);
      setPassword('');
      setInfoMessage(
        data.message ||
          `Auto-generated password sent to ${data.maskedRecipient || ownerEmailMasked}.`
      );
      setStep('verify');
    } catch {
      setError('Network error requesting emailed password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await requestPassword();
  };

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!challengeId) {
      setError('Please request a fresh password first.');
      setStep('request');
      return;
    }
    if (!password.trim()) {
      setError('Enter the auto-generated password sent to your email.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          password: password.trim(),
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AdminUserSession;
        error?: string;
      };

      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Invalid or expired password.');
        return;
      }

      onAuthenticated(data.token, data.user);
    } catch {
      setError('Network error verifying password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0E0E10] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <img
            src={sanitizeImageUrl(settings.logoUrl, IMAGES.logoChef)}
            alt={settings.businessName}
            referrerPolicy="no-referrer"
            className="w-20 h-20 object-contain mx-auto"
          />
          <div>
            <p className="text-xs font-semibold text-[#FACC15] tracking-wide">
              {settings.businessName} · Admin Portal
            </p>
            <h1 className="font-display font-bold text-2xl text-white mt-1">
              Owner-Locked CMS Access
            </h1>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-6 sm:p-8 shadow-2xl">
          {loading ? (
            <p className="text-sm text-neutral-600 text-center py-6">
              Checking admin security status...
            </p>
          ) : step === 'request' ? (
            <form onSubmit={handleRequestSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Owner Email Verification Required</span>
                </div>
                <h2 className="font-display font-bold text-xl text-[#141416]">
                  Request Login Password
                </h2>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Every login generates a fresh single-use password sent exclusively to{' '}
                  <strong className="font-mono text-[#141416]">{ownerEmailMasked}</strong>. The
                  Admin Panel stays locked until that password is entered.
                </p>
              </div>

              {!emailConfigured && (
                <div
                  role="status"
                  className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1.5"
                >
                  <div className="flex items-center gap-1.5 font-bold text-amber-900">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Email Delivery Setup Needed</span>
                  </div>
                  <p className="leading-relaxed">
                    To receive auto-generated passwords at{' '}
                    <span className="font-mono font-semibold">{ownerEmailMasked}</span>, add{' '}
                    <code className="font-mono bg-amber-100 px-1 rounded">SMTP_USER</code> and{' '}
                    <code className="font-mono bg-amber-100 px-1 rounded">SMTP_PASS</code> (16-char
                    Gmail App Password) — or{' '}
                    <code className="font-mono bg-amber-100 px-1 rounded">RESEND_API_KEY</code> — in
                    the AI Studio <strong>Secrets</strong> panel.
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-identifier"
                  className="block text-xs font-semibold text-neutral-700 mb-1"
                >
                  Authorized Owner Email or Approved User ID
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-identifier"
                    type="text"
                    required
                    autoFocus
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Enter owner email or User ID"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-[#DC2626]"
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !emailConfigured}
                className="w-full py-3 min-h-[46px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Generating & Emailing Password...'
                    : 'Send Auto-Generated Password to Email'}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifySubmit} className="space-y-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>Step 2 · Enter Emailed Password</span>
                </div>
                <h2 className="font-display font-bold text-xl text-[#141416]">
                  Unlock Admin Dashboard
                </h2>
              </div>

              {infoMessage && (
                <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-1">
                  <p>{infoMessage}</p>
                  <p className="font-mono text-[11px] text-emerald-700">
                    Recipient: {maskedRecipient} ·{' '}
                    {secondsLeft > 0
                      ? `Expires in ${formatCountdown(secondsLeft)}`
                      : 'Password expired — request a new one'}
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-otp-password"
                  className="block text-xs font-semibold text-neutral-700 mb-1"
                >
                  Auto-Generated One-Time Password
                </label>
                <div className="relative">
                  <input
                    id="auth-otp-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value.toUpperCase())}
                    placeholder="XXXX-XXXX"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-neutral-300 font-mono text-base tracking-widest uppercase focus:outline-none focus:border-[#DC2626]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || secondsLeft === 0}
                className="w-full py-3 min-h-[46px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {submitting ? 'Verifying...' : 'Verify & Open Admin Panel'}
              </button>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => requestPassword()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Resend Fresh Password</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfoMessage('');
                    setPassword('');
                    setChallengeId('');
                    setStep('request');
                  }}
                  className="text-xs font-semibold text-neutral-600 hover:text-[#141416] cursor-pointer"
                >
                  ← Change Email / User ID
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="text-center">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-300 hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Public Website</span>
          </button>
        </div>
      </div>
    </div>
  );
}
