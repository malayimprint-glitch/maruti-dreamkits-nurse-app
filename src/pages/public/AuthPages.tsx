import { type FormEvent, useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowRight, KeyRound, Loader2, ShieldCheck, UserCheck } from 'lucide-react';
import { PORTAL_LOGO_SRC, PublicShell } from '@/components/layout/PortalShell';
import { InlineNotice, SurfaceCard } from '@/components/ui-kit';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';

export function RegisterPage() {
  const [, setLocation] = useLocation();
  const { setSession } = useAuth();
  const { tr } = useLanguage();

  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [consentTermsPrivacy, setConsentTermsPrivacy] = useState(false);
  const [consentDataProcessing, setConsentDataProcessing] = useState(false);
  const [consentOptionalComms, setConsentOptionalComms] = useState(false);
  const [otp, setOtp] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = window.setInterval(() => setResendTimer((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(t);
  }, [resendTimer]);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!consentTermsPrivacy || !consentDataProcessing) {
      setError('Please review the Personal Data Notice and confirm the two required consent checkboxes.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: {
          fullName,
          email,
          mobile,
          password,
          consentTermsPrivacy,
          consentDataProcessing,
          consentOptionalComms,
        },
      });
      setEmail(res.email);
      setDevOtpPreview(res.devOtpPreview || '');
      setStep('otp');
      setResendTimer(30);
    } catch (err: any) {
      setError(err?.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/verify-otp', {
        method: 'POST',
        body: { email, otp },
      });
      setSession(res.token, res.user);
      setLocation('/nurse/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Invalid OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (resendTimer > 0) return;
    setError('');
    try {
      const res = await apiRequest('/api/auth/resend-otp', {
        method: 'POST',
        body: { email },
      });
      setDevOtpPreview(res.devOtpPreview || '');
      setResendTimer(30);
    } catch (err: any) {
      setError(err?.message || 'Could not resend OTP.');
    }
  };

  return (
    <PublicShell>
      <div className="mx-auto max-w-lg px-4 py-10 sm:px-6">
        <SurfaceCard className="p-6 sm:p-8">
          <div className="space-y-3">
            <img
              src={PORTAL_LOGO_SRC}
              alt="Maruti Dreamkits — MD Nurse"
              className="h-10 w-auto object-contain"
            />
            <div>
              <h1 className="font-display text-2xl font-bold text-[#172B4D]">
                {step === 'details'
                  ? tr('Join as a Nurse', 'नर्स के रूप में जुड़ें')
                  : tr('Verify 6-Digit OTP', '6-अंकों का OTP सत्यापित करें')}
              </h1>
              <p className="text-xs text-[#4A5D75]">
                {step === 'details'
                  ? tr('Step 1 of 2 • Quick free account', 'चरण 1/2 • निःशुल्क खाता बनाएं')
                  : tr(`Step 2 of 2 • Code sent to ${email}`, `चरण 2/2 • ${email} पर कोड भेजा गया`)}
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-5">
              <InlineNotice tone="error">{error}</InlineNotice>
            </div>
          )}

          {step === 'details' ? (
            <form onSubmit={(e) => void handleRegister(e)} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                  {tr('Full Name *', 'पूरा नाम *')}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Priya Deshmukh"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-[#145DA0] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                  {tr('Email Address *', 'ईमेल पता *')}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya.nurse@example.in"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-[#145DA0] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                  {tr('10-Digit Mobile Number *', '10-अंकों का मोबाइल नंबर *')}
                </label>
                <div className="flex">
                  <span className="inline-flex h-11 items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 font-mono text-sm text-slate-600">
                    +91
                  </span>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="h-11 w-full rounded-r-lg border border-slate-300 px-3.5 font-mono text-sm focus:border-[#145DA0] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                  {tr('Password (8+ characters) *', 'पासवर्ड (कम से कम 8 अक्षर) *')}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tr('Create a password', 'पासवर्ड चुनें')}
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-[#145DA0] focus:outline-none"
                />
              </div>

              {/* Concise Personal Data Notice + Granular Consents (Unbundled) */}
              <div className="rounded-xl border border-[#8EAA91]/50 bg-[#F8F7F1] p-3.5 text-xs text-[#29332D]/85 space-y-2.5">
                <p className="font-bold text-[#214C38]">
                  {tr('Personal Data Notice (Summary)', 'व्यक्तिगत डेटा सूचना (संक्षेप)')}
                </p>
                <p className="leading-relaxed">
                  {tr(
                    'Maruti Dreamkits collects your name, mobile, email, professional credentials, and verification documents strictly for nurse onboarding, Admin verification, and eligible care opportunity matching. You can manage consents or submit data/grievance requests anytime in Privacy & Settings.',
                    'मारुति ड्रीमकिट्स आपका नाम, मोबाइल, ईमेल, योग्यता और दस्तावेज़ केवल नर्स पंजीकरण, एडमिन सत्यापन और उपयुक्त केयर अवसरों के लिए एकत्र करता है।'
                  )}{' '}
                  <Link href="/legal" className="font-bold text-[#214C38] underline">
                    {tr('Read Legal & Privacy Centre', 'गोपनीयता और कानूनी केंद्र पढ़ें')}
                  </Link>
                </p>

                <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    required
                    checked={consentTermsPrivacy}
                    onChange={(e) => setConsentTermsPrivacy(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#8EAA91] accent-[#214C38]"
                  />
                  <span>
                    <strong>*</strong> {tr('I accept the', 'मैं स्वीकार करता/करती हूँ')}{' '}
                    <Link href="/terms" className="font-bold text-[#214C38] underline">
                      {tr('Terms of Use', 'उपयोग की शर्तें')}
                    </Link>{' '}
                    {tr('and', 'और')}{' '}
                    <Link href="/privacy" className="font-bold text-[#214C38] underline">
                      {tr('Privacy Policy', 'गोपनीयता नीति')}
                    </Link>
                    .
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={consentDataProcessing}
                    onChange={(e) => setConsentDataProcessing(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#8EAA91] accent-[#214C38]"
                  />
                  <span>
                    <strong>*</strong>{' '}
                    {tr(
                      'I consent to Maruti Dreamkits processing my personal, qualification, and uploaded verification data for nurse onboarding and review.',
                      'मैं नर्स पंजीकरण और सत्यापन के लिए अपने व्यक्तिगत और दस्तावेज़ डेटा के उपयोग की सहमति देता/देती हूँ।'
                    )}
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer border-t border-[#E4F1E7] pt-2">
                  <input
                    type="checkbox"
                    checked={consentOptionalComms}
                    onChange={(e) => setConsentOptionalComms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#8EAA91] accent-[#214C38]"
                  />
                  <span className="text-[#29332D]/75">
                    <strong>{tr('(Optional)', '(वैकल्पिक)')}</strong>{' '}
                    {tr(
                      'Send me care opportunity alerts, training updates, and non-essential portal notifications. (You can opt out anytime.)',
                      'मुझे केयर अवसर अलर्ट और प्रशिक्षण अपडेट भेजें (कभी भी बंद किया जा सकता है)।'
                    )}
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#214C38] text-sm font-semibold text-white hover:bg-[#1a3d2d] disabled:opacity-60 cursor-pointer"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {tr('Continue & Send OTP', 'आगे बढ़ें और OTP भेजें')}
                <ArrowRight className="h-4 w-4" />
              </button>

              <p className="pt-2 text-center text-sm text-[#29332D]/75">
                {tr('Already have an account?', 'पहले से खाता है?')}{' '}
                <Link href="/login" className="font-semibold text-[#214C38] hover:underline">
                  {tr('Sign in', 'साइन इन करें')}
                </Link>
              </p>
            </form>
          ) : (
            <form onSubmit={(e) => void handleVerifyOtp(e)} className="mt-6 space-y-5">
              {devOtpPreview && (
                <InlineNotice tone="info" title={tr('Preview OTP Code', 'प्रीव्यू OTP कोड')}>
                  {tr('Your 6-digit OTP:', 'आपका 6-अंकों का OTP:')}{' '}
                  <span className="font-mono text-base font-bold tracking-widest">{devOtpPreview}</span>
                </InlineNotice>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                  {tr('Enter 6-Digit OTP *', '6-अंकों का OTP दर्ज करें *')}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="h-12 w-full rounded-lg border border-slate-300 px-4 text-center font-mono text-xl font-bold tracking-[0.4em] focus:border-[#145DA0] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy || otp.length !== 6}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145DA0] text-sm font-semibold text-white hover:bg-[#0F487D] disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {tr('Verify & Open Portal', 'सत्यापित करें और पोर्टल खोलें')}
              </button>

              <div className="flex items-center justify-between text-xs text-[#4A5D75]">
                <button type="button" onClick={() => setStep('details')} className="font-semibold hover:text-[#172B4D]">
                  {tr('Edit details', 'विवरण बदलें')}
                </button>
                <button
                  type="button"
                  disabled={resendTimer > 0}
                  onClick={() => void handleResend()}
                  className="font-semibold text-[#145DA0] disabled:text-slate-400"
                >
                  {resendTimer > 0 ? tr(`Resend in ${resendTimer}s`, `${resendTimer}s में फिर भेजें`) : tr('Resend OTP', 'OTP फिर भेजें')}
                </button>
              </div>
            </form>
          )}
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}

export function LoginPage() {
  const [, setLocation] = useLocation();
  const { meta, refreshMeta, setSession } = useAuth();
  const { tr } = useLanguage();

  const [tab, setTab] = useState<'nurse' | 'admin'>('nurse');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const [adminName, setAdminName] = useState('Maruti Dreamkits Admin');
  const [adminEmail, setAdminEmail] = useState('admin@marutidreamkits.com');
  const [adminPassword, setAdminPassword] = useState('');

  const [pendingOtpEmail, setPendingOtpEmail] = useState('');
  const [pendingOtpPreview, setPendingOtpPreview] = useState('');
  const [otpInput, setOtpInput] = useState('');

  const [busy, setBusy] = useState(false);
  const [testBusyEmail, setTestBusyEmail] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleNurseLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      setSession(res.token, res.user);
      setLocation('/nurse/dashboard');
    } catch (err: any) {
      if (err?.data?.requiresOtp) {
        setPendingOtpEmail(err.data.email);
        setPendingOtpPreview(err.data.devOtpPreview || '');
      }
      setError(err?.message || 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickTestNurse = async (email: string) => {
    setTestBusyEmail(email);
    setError('');
    try {
      const res = await apiRequest('/api/auth/test-nurse', {
        method: 'POST',
        body: { email },
      });
      setSession(res.token, res.user);
      setLocation('/nurse/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Test nurse sign-in failed.');
    } finally {
      setTestBusyEmail(null);
    }
  };

  const handleQuickTestReviewer = async () => {
    setTestBusyEmail('clinical_reviewer');
    setError('');
    try {
      const res = await apiRequest('/api/auth/test-reviewer', {
        method: 'POST',
      });
      setSession(res.token, res.user);
      setLocation('/admin/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Clinical Reviewer preview sign-in failed.');
    } finally {
      setTestBusyEmail(null);
    }
  };

  const handlePendingOtpVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/verify-otp', {
        method: 'POST',
        body: { email: pendingOtpEmail, otp: otpInput },
      });
      setSession(res.token, res.user);
      setLocation('/nurse/dashboard');
    } catch (err: any) {
      setError(err?.message || 'OTP verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminClaim = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/admin/claim', {
        method: 'POST',
        body: { fullName: adminName, email: adminEmail, password: adminPassword },
      });
      await refreshMeta();
      setSession(res.token, res.user);
      setLocation('/admin/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Unable to initialize Admin account.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/admin/login', {
        method: 'POST',
        body: { email: adminEmail, password: adminPassword },
      });
      setSession(res.token, res.user);
      setLocation('/admin/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Admin login failed.');
    } finally {
      setBusy(false);
    }
  };

  const needsFirstRunClaim = meta && !meta.adminClaimed && !meta.envAdminMode;

  return (
    <PublicShell>
      <div className="mx-auto max-w-lg space-y-5 px-4 py-10 sm:px-6">
        <SurfaceCard className="p-6 sm:p-8">
          <div className="mb-5 flex justify-center">
            <img
              src={PORTAL_LOGO_SRC}
              alt="Maruti Dreamkits — MD Nurse"
              className="h-10 w-auto object-contain"
            />
          </div>
          <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('nurse');
                setError('');
              }}
              className={`h-9 rounded-md text-sm font-semibold transition-colors ${
                tab === 'nurse' ? 'bg-white text-[#145DA0] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tr('Nurse Sign In', 'नर्स साइन इन')}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('admin');
                setError('');
              }}
              className={`h-9 rounded-md text-sm font-semibold transition-colors ${
                tab === 'admin' ? 'bg-white text-[#145DA0] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tr('Admin / Reviewer', 'एडमिन / समीक्षक')}
            </button>
          </div>

          {error && (
            <div className="mt-5">
              <InlineNotice tone="error">{error}</InlineNotice>
            </div>
          )}

          {tab === 'nurse' ? (
            pendingOtpEmail ? (
              <form onSubmit={(e) => void handlePendingOtpVerify(e)} className="mt-6 space-y-4">
                {pendingOtpPreview && (
                  <InlineNotice tone="info" title={tr('Complete OTP Verification', 'OTP सत्यापन पूरा करें')}>
                    {tr('Preview OTP:', 'प्रीव्यू OTP:')}{' '}
                    <span className="font-mono font-bold">{pendingOtpPreview}</span>
                  </InlineNotice>
                )}
                <input
                  type="text"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-center font-mono text-lg font-bold tracking-widest"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145DA0] text-sm font-semibold text-white"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {tr('Verify & Sign In', 'सत्यापित करें')}
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleNurseLogin(e)} className="mt-6 space-y-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-[#172B4D]">
                    {tr('Nurse Sign In', 'नर्स साइन इन')}
                  </h1>
                  <p className="mt-0.5 text-xs text-[#4A5D75]">
                    {tr('Manage your profile, Get Verified, and view bookings.', 'अपनी प्रोफ़ाइल, वेरिफिकेशन और बुकिंग देखें।')}
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                    {tr('Email or Mobile', 'ईमेल या मोबाइल')}
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="nurse@example.in"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                    {tr('Password', 'पासवर्ड')}
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145DA0] text-sm font-semibold text-white hover:bg-[#0F487D] disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {tr('Sign In', 'साइन इन करें')}
                </button>

                <p className="pt-1 text-center text-sm text-[#4A5D75]">
                  {tr('New nurse?', 'नई नर्स हैं?')}{' '}
                  <Link href="/register" className="font-semibold text-[#145DA0] hover:underline">
                    {tr('Register free', 'निःशुल्क पंजीकरण करें')}
                  </Link>
                </p>
              </form>
            )
          ) : needsFirstRunClaim ? (
            <form onSubmit={(e) => void handleAdminClaim(e)} className="mt-6 space-y-4">
              <InlineNotice tone="info" title={tr('One-Time Admin Setup', 'पहली बार एडमिन सेटअप')}>
                {tr(
                  'Set your Admin email and password (10+ chars) once to unlock the Admin Verification Desk.',
                  'एडमिन डेस्क शुरू करने के लिए एक बार अपना एडमिन ईमेल और पासवर्ड (10+ अक्षर) सेट करें।'
                )}
              </InlineNotice>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Admin Name</label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Admin Email</label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                  Admin Password (10+ chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145DA0] text-sm font-semibold text-white hover:bg-[#0F487D]"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                {tr('Set Password & Open Admin Desk', 'पासवर्ड सेट करें और खोलें')}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleAdminLogin(e)} className="mt-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#145DA0]" />
                <h1 className="font-display text-xl font-bold text-[#172B4D]">
                  {tr('Admin & Clinical Reviewer Sign In', 'एडमिन और क्लिनिकल समीक्षक साइन इन')}
                </h1>
              </div>

              {!meta?.envAdminMode && (
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                    {tr('Staff Email (Admin or Clinical Reviewer)', 'स्टाफ़ ईमेल (एडमिन या क्लिनिकल समीक्षक)')}
                  </label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                  {meta?.envAdminMode ? 'Admin Passcode' : 'Password'}
                </label>
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145DA0] text-sm font-semibold text-white hover:bg-[#0F487D]"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {tr('Sign In to Verification Desk', 'सत्यापन डेस्क में साइन इन करें')}
              </button>
            </form>
          )}
        </SurfaceCard>

        {tab === 'admin' && meta?.previewTestLoginEnabled && (
          <SurfaceCard className="p-5">
            <div className="flex items-center gap-2 text-[#145DA0]">
              <ShieldCheck className="h-4 w-4" />
              <p className="text-xs font-bold uppercase tracking-wider">
                {tr('Quick Clinical Reviewer Sign-In (Preview)', 'त्वरित क्लिनिकल समीक्षक साइन-इन (प्रीव्यू)')}
              </p>
            </div>
            <p className="mt-1 text-xs text-[#4A5D75]">
              {tr(
                'Inspect clinical dossiers, verify credentials, and run competency assessments with Clinical Reviewer permissions:',
                'क्लिनिकल समीक्षक अनुमतियों के साथ दस्तावेज़ और दक्षता मूल्यांकन देखें:'
              )}
            </p>
            <button
              type="button"
              disabled={testBusyEmail !== null}
              onClick={() => void handleQuickTestReviewer()}
              className="mt-3 flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-[#145DA0]/40 hover:bg-[#F0F7FC]"
            >
              <div>
                <p className="text-sm font-bold text-[#172B4D]">Sr. Madhuri Joshi (RN)</p>
                <p className="text-xs text-[#4A5D75]">Clinical Reviewer • Document & Competency Assessment Access</p>
              </div>
              {testBusyEmail === 'clinical_reviewer' ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#145DA0]" />
              ) : (
                <ArrowRight className="h-4 w-4 text-[#145DA0]" />
              )}
            </button>
          </SurfaceCard>
        )}

        {/* Preview Mode 1-Click Test Nurse Accounts */}
        {tab === 'nurse' && meta?.previewTestLoginEnabled && (
          <SurfaceCard className="p-5">
            <div className="flex items-center gap-2 text-[#145DA0]">
              <UserCheck className="h-4 w-4" />
              <p className="text-xs font-bold uppercase tracking-wider">
                {tr('Quick Test Nurse Sign-In (Preview)', 'त्वरित टेस्ट नर्स साइन-इन (प्रीव्यू)')}
              </p>
            </div>
            <p className="mt-1 text-xs text-[#4A5D75]">
              {tr('Try the logged-in Nurse Portal immediately with a sample profile:', 'नमूना प्रोफ़ाइल के साथ तुरंत नर्स पोर्टल देखें:')}
            </p>
            <div className="mt-3 space-y-2">
              {[
                {
                  email: 'ananya.sharma@marutidreamkits.in',
                  name: 'Ananya Sharma',
                  tag: tr('Approved • Verified Badge & Duties', 'स्वीकृत • वेरिफाइड बैज और बुकिंग'),
                },
                {
                  email: 'nisha.menon@marutidreamkits.in',
                  name: 'Nisha Menon',
                  tag: tr('Approved • Assessment Slot Booked', 'स्वीकृत • असेसमेंट स्लॉट बुक'),
                },
                {
                  email: 'farah.ali@marutidreamkits.in',
                  name: 'Farah Ali',
                  tag: tr('Correction Required • Test Upload', 'सुधार आवश्यक • अपलोड टेस्ट'),
                },
              ].map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={testBusyEmail !== null}
                  onClick={() => void handleQuickTestNurse(acc.email)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-[#145DA0]/40 hover:bg-[#F0F7FC]"
                >
                  <div>
                    <p className="text-sm font-bold text-[#172B4D]">{acc.name}</p>
                    <p className="text-xs text-[#4A5D75]">{acc.tag}</p>
                  </div>
                  {testBusyEmail === acc.email ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#145DA0]" />
                  ) : (
                    <ArrowRight className="h-4 w-4 text-[#145DA0]" />
                  )}
                </button>
              ))}
            </div>
          </SurfaceCard>
        )}
      </div>
    </PublicShell>
  );
}
