import { type FormEvent, useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import { PORTAL_LOGO_SRC, PublicShell } from '@/components/layout/PortalShell';
import { InlineNotice, SurfaceCard } from '@/components/ui-kit';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';
import { supabase } from '@/lib/supabase';

export function RegisterPage() {
  const [, setLocation] = useLocation();
  const { refreshUser } = useAuth();
  const { tr } = useLanguage();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');

  // Itemized DPDP Act 2023 Consent Checkboxes (Unbundled)
  const [consentIdentityProfile, setConsentIdentityProfile] = useState(false);
  const [consentKycVault, setConsentKycVault] = useState(false);
  const [consentTermsPolicies, setConsentTermsPolicies] = useState(false);
  const [consentOptionalAlerts, setConsentOptionalAlerts] = useState(false);

  const [confirmationSent, setConfirmationSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = window.setInterval(() => setResendTimer((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(t);
  }, [resendTimer]);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (mobile.length !== 10) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!consentIdentityProfile || !consentKycVault || !consentTermsPolicies) {
      setError('Please confirm all three mandatory itemized DPDP consent items to register.');
      return;
    }

    setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const dpdpConsents = {
        identity_and_profile_processing: consentIdentityProfile,
        kyc_vault_and_background_review: consentKycVault,
        terms_privacy_and_refund_policies: consentTermsPolicies,
        optional_opportunity_alerts: consentOptionalAlerts,
      };

      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          data: {
            full_name: fullName.trim(),
            mobile,
            role: 'nurse',
            dpdp_consents: dpdpConsents,
          },
        },
      });

      if (signUpErr) {
        throw new Error(signUpErr.message || 'Registration failed.');
      }

      if (data.session) {
        await refreshUser();
        setLocation('/nurse/profile');
        return;
      }

      // Email verification link sent by Supabase Auth
      setEmail(normalizedEmail);
      setConfirmationSent(true);
      setResendTimer(30);
    } catch (err: any) {
      setError(err?.message || 'Registration failed. Please check your details and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (resendTimer > 0 || !email) return;
    setError('');
    setInfo('');
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/login` },
      });
      if (resendErr) throw resendErr;
      setInfo(`Verification email re-sent to ${email}.`);
      setResendTimer(30);
    } catch (err: any) {
      setError(err?.message || 'Could not resend verification email.');
    }
  };

  return (
    <PublicShell>
      <div className="mx-auto max-w-lg space-y-4 px-4 py-8 sm:px-6 sm:py-10">
        {!confirmationSent && (
          <div className="rounded-2xl border border-[#DCE6DE] bg-[#E4F1E7]/75 p-4 sm:p-5">
            <p className="text-xs font-bold text-[#214C38]">
              {tr('Before You Register — What to Expect', 'पंजीकरण से पहले ज़रूरी जानकारी')}
            </p>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#29332D]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#214C38]" />
                <span>
                  <strong>What you will need:</strong> Email, 10-digit mobile number, qualifications, clinical skills, and
                  Government Photo ID &amp; Address Proof.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#214C38]" />
                <span>
                  <strong>India Data Residency:</strong> Your profile and KYC documents are stored privately in{' '}
                  <strong>Mumbai (ap-south-1)</strong> with 60-second signed document links.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#214C38]" />
                <span>
                  <strong>Admin review required:</strong> Profile approval unlocks eligible homecare opportunities.
                  Registration does not guarantee employment or shift allocation.
                </span>
              </li>
            </ul>
          </div>
        )}

        <SurfaceCard className="p-6 sm:p-8">
          <div className="space-y-3">
            <img
              src={PORTAL_LOGO_SRC}
              alt="Maruti Dreamkits — MD Nurse"
              className="h-10 w-auto object-contain"
            />
            <div>
              <h1 className="font-display text-2xl font-bold text-[#29332D]">
                {confirmationSent
                  ? tr('Confirm Your Email Address', 'अपना ईमेल सत्यापित करें')
                  : tr('Register as a Nurse', 'नर्स के रूप में पंजीकरण करें')}
              </h1>
              <p className="text-xs text-[#4C5D53]">
                {confirmationSent
                  ? tr(`Verification link sent to ${email}`, `${email} पर सत्यापन लिंक भेजा गया`)
                  : tr('Free nurse account · Secured by Supabase Auth', 'निःशुल्क नर्स खाता')}
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-5">
              <InlineNotice tone="error">{error}</InlineNotice>
            </div>
          )}

          {info && (
            <div className="mt-5">
              <InlineNotice tone="success">{info}</InlineNotice>
            </div>
          )}

          {confirmationSent ? (
            <div className="mt-6 space-y-5">
              <div className="rounded-2xl border border-[#C5DEC9] bg-[#E4F1E7]/70 p-5 text-center space-y-2.5">
                <MailCheck className="mx-auto h-10 w-10 text-[#214C38]" />
                <p className="text-sm font-bold text-[#29332D]">Check your email inbox to activate your account</p>
                <p className="text-xs leading-relaxed text-[#4C5D53]">
                  We sent a secure verification link to <strong>{email}</strong>. Click the link in your email, then
                  sign in with your email and password to complete your Nurse Profile and Document Vault.
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Link
                  href="/login"
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#214C38] text-sm font-semibold text-white hover:bg-[#193A2B]"
                >
                  Go to Sign In <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  disabled={resendTimer > 0}
                  onClick={() => void handleResendConfirmation()}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#DCE6DE] bg-white px-4 text-xs font-semibold text-[#214C38] hover:bg-[#F8F7F1] disabled:opacity-50 cursor-pointer"
                >
                  {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend Link'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleRegister(e)} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#29332D]">
                  {tr('Full Legal Name *', 'पूरा नाम *')}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Priya Deshmukh"
                  className="h-11 w-full rounded-lg border border-[#DCE6DE] px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#29332D]">
                  {tr('Email Address *', 'ईमेल पता *')}
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya.nurse@example.in"
                  className="h-11 w-full rounded-lg border border-[#DCE6DE] px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#29332D]">
                  {tr('10-Digit Mobile Number *', '10-अंकों का मोबाइल नंबर *')}
                </label>
                <div className="flex">
                  <span className="inline-flex h-11 items-center rounded-l-lg border border-r-0 border-[#DCE6DE] bg-[#F8F7F1] px-3 font-mono text-sm text-[#4C5D53]">
                    +91
                  </span>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="h-11 w-full rounded-r-lg border border-[#DCE6DE] px-3.5 font-mono text-sm focus:border-[#214C38] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#29332D]">
                  {tr('Password (8+ characters) *', 'पासवर्ड (कम से कम 8 अक्षर) *')}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tr('Create a strong password', 'मज़बूत पासवर्ड चुनें')}
                  className="h-11 w-full rounded-lg border border-[#DCE6DE] px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                />
              </div>

              {/* Itemized DPDP Act 2023 Consent Notice (Unbundled) */}
              <div className="rounded-xl border border-[#8EAA91]/50 bg-[#F8F7F1] p-4 text-xs text-[#29332D]/90 space-y-3">
                <div>
                  <p className="font-bold text-[#214C38]">
                    {tr('Itemized DPDP Act 2023 Data Notice & Consent', 'DPDP अधिनियम 2023 डेटा सूचना और सहमति')}
                  </p>
                  <p className="mt-1 leading-relaxed text-[#4C5D53]">
                    Maruti Dreamkits collects only the personal data listed below, stored in{' '}
                    <strong>Mumbai (ap-south-1), India</strong>. You may withdraw optional consent or request data
                    erasure anytime via{' '}
                    <Link href="/privacy" className="font-bold text-[#214C38] underline">
                      Privacy Policy
                    </Link>{' '}
                    or Privacy &amp; Settings.
                  </p>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={consentIdentityProfile}
                    onChange={(e) => setConsentIdentityProfile(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#8EAA91] accent-[#214C38]"
                  />
                  <span>
                    <strong>* 1. Identity &amp; Profile Processing:</strong> I consent to processing my legal name,
                    email, mobile number, nursing qualifications, skills, and shift preferences for onboarding and
                    opportunity matching.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={consentKycVault}
                    onChange={(e) => setConsentKycVault(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#8EAA91] accent-[#214C38]"
                  />
                  <span>
                    <strong>* 2. Private KYC Vault &amp; Verification:</strong> I consent to storing my Government ID,
                    Address Proof, and Nursing Certificates in private Mumbai storage (<code>nurse-kyc-docs</code>) for
                    verification by authorised Maruti Dreamkits reviewers.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={consentTermsPolicies}
                    onChange={(e) => setConsentTermsPolicies(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#8EAA91] accent-[#214C38]"
                  />
                  <span>
                    <strong>* 3. Platform Policies:</strong> I accept the{' '}
                    <Link href="/terms" className="font-bold text-[#214C38] underline">
                      Terms of Use
                    </Link>
                    ,{' '}
                    <Link href="/privacy" className="font-bold text-[#214C38] underline">
                      Privacy Policy
                    </Link>
                    , and{' '}
                    <Link href="/refund-policy" className="font-bold text-[#214C38] underline">
                      Refund Policy
                    </Link>
                    .
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer border-t border-[#DCE6DE] pt-2.5">
                  <input
                    type="checkbox"
                    checked={consentOptionalAlerts}
                    onChange={(e) => setConsentOptionalAlerts(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#8EAA91] accent-[#214C38]"
                  />
                  <span className="text-[#4C5D53]">
                    <strong>(Optional) 4. Opportunity Alerts:</strong> Send me matched homecare shift alerts and portal
                    updates. (Unbundled — you can opt out anytime.)
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#214C38] text-sm font-semibold text-white hover:bg-[#193A2B] disabled:opacity-60 cursor-pointer"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {tr('Create Nurse Account', 'नर्स खाता बनाएं')}
                <ArrowRight className="h-4 w-4" />
              </button>

              <p className="pt-2 text-center text-sm text-[#4C5D53]">
                {tr('Already have an account?', 'पहले से खाता है?')}{' '}
                <Link href="/login" className="font-semibold text-[#214C38] hover:underline">
                  {tr('Sign in', 'साइन इन करें')}
                </Link>
              </p>
            </form>
          )}
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}

export function LoginPage() {
  const [, setLocation] = useLocation();
  const { refreshUser } = useAuth();
  const { tr } = useLanguage();

  const [mode, setMode] = useState<'signin' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInErr) {
        throw new Error(signInErr.message || 'Invalid email or password.');
      }

      const resolved = await refreshUser();
      if (resolved?.role === 'admin' || resolved?.role === 'clinical_reviewer') {
        setLocation('/admin/dashboard');
      } else {
        setLocation('/nurse/dashboard');
      }
    } catch (err: any) {
      setError(err?.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetErr) throw resetErr;
      setNotice(
        `If an account exists for ${email.trim().toLowerCase()}, a password reset link has been sent to your inbox.`
      );
    } catch (err: any) {
      setError(err?.message || 'Could not send password reset email.');
    } finally {
      setBusy(false);
    }
  };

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

          {error && (
            <div className="mb-4">
              <InlineNotice tone="error">{error}</InlineNotice>
            </div>
          )}

          {notice && (
            <div className="mb-4">
              <InlineNotice tone="success">{notice}</InlineNotice>
            </div>
          )}

          {mode === 'signin' ? (
            <form onSubmit={(e) => void handleSignIn(e)} className="space-y-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#214C38]" />
                <div>
                  <h1 className="font-display text-xl font-bold text-[#29332D]">
                    {tr('Sign In to Maruti Dreamkits', 'मारुति ड्रीमकिट्स में साइन इन करें')}
                  </h1>
                  <p className="text-xs text-[#4C5D53]">
                    {tr(
                      'Persistent email & password sign-in for Nurses, Clinical Reviewers, and Admins.',
                      'नर्सों, क्लिनिकल समीक्षकों और एडमिन के लिए सुरक्षित ईमेल और पासवर्ड लॉगिन।'
                    )}
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#29332D]">
                  {tr('Email Address', 'ईमेल पता')}
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.in"
                  className="h-11 w-full rounded-lg border border-[#DCE6DE] px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-sm font-semibold text-[#29332D]">
                    {tr('Password', 'पासवर्ड')}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setNotice('');
                    }}
                    className="text-xs font-semibold text-[#214C38] hover:underline cursor-pointer"
                  >
                    {tr('Forgot password?', 'पासवर्ड भूल गए?')}
                  </button>
                </div>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-lg border border-[#DCE6DE] px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#214C38] text-sm font-semibold text-white hover:bg-[#193A2B] disabled:opacity-60 cursor-pointer"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {tr('Sign In', 'साइन इन करें')}
              </button>

              <p className="pt-1 text-center text-sm text-[#4C5D53]">
                {tr('New nurse?', 'नई नर्स हैं?')}{' '}
                <Link href="/register" className="font-semibold text-[#214C38] hover:underline">
                  {tr('Register free', 'निःशुल्क पंजीकरण करें')}
                </Link>
              </p>
            </form>
          ) : (
            <form onSubmit={(e) => void handleForgotPassword(e)} className="space-y-4">
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-5 w-5 text-[#214C38]" />
                <div>
                  <h1 className="font-display text-xl font-bold text-[#29332D]">
                    {tr('Reset Your Password', 'पासवर्ड रीसेट करें')}
                  </h1>
                  <p className="text-xs text-[#4C5D53]">
                    Enter your registered email to receive a secure password recovery link.
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#29332D]">
                  {tr('Registered Email Address', 'पंजीकृत ईमेल पता')}
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.in"
                  className="h-11 w-full rounded-lg border border-[#DCE6DE] px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#214C38] text-sm font-semibold text-white hover:bg-[#193A2B] disabled:opacity-60 cursor-pointer"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Send Password Reset Link
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setNotice('');
                }}
                className="w-full text-center text-xs font-semibold text-[#214C38] hover:underline cursor-pointer"
              >
                ← Back to Sign In
              </button>
            </form>
          )}
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}

export function ResetPasswordPage() {
  const [, setLocation] = useLocation();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) throw updateErr;
      setDone(true);
      window.setTimeout(() => setLocation('/login'), 1800);
    } catch (err: any) {
      setError(err?.message || 'Unable to reset password. Please open the latest recovery link from your email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicShell>
      <div className="mx-auto max-w-lg px-4 py-10 sm:px-6">
        <SurfaceCard className="p-6 sm:p-8">
          <div className="mb-5 flex justify-center">
            <img
              src={PORTAL_LOGO_SRC}
              alt="Maruti Dreamkits — MD Nurse"
              className="h-10 w-auto object-contain"
            />
          </div>

          <h1 className="font-display text-xl font-bold text-[#29332D]">Set a New Password</h1>
          <p className="mt-1 text-xs text-[#4C5D53]">
            Choose a strong password (minimum 8 characters) for your Maruti Dreamkits Nurse Portal account.
          </p>

          {error && (
            <div className="mt-4">
              <InlineNotice tone="error">{error}</InlineNotice>
            </div>
          )}

          {done ? (
            <div className="mt-5">
              <InlineNotice tone="success" title="Password Updated">
                Your password has been updated securely. Redirecting you to Sign In...
              </InlineNotice>
            </div>
          ) : (
            <form onSubmit={(e) => void handleUpdatePassword(e)} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#29332D]">New Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-lg border border-[#DCE6DE] px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#29332D]">Confirm New Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-lg border border-[#DCE6DE] px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#214C38] text-sm font-semibold text-white hover:bg-[#193A2B] disabled:opacity-60 cursor-pointer"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Update Password
              </button>
            </form>
          )}
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}
