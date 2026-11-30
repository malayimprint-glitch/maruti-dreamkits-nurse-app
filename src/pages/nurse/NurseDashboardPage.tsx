import { useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  BriefcaseMedical,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  MessageSquare,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { apiRequest } from '@/lib/api';
import { useLanguage } from '@/context/language-context';

export function NurseDashboardPage() {
  const { tr } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/nurse/overview');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load nurse dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <WorkspaceShell>
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" />
          Loading your Nurse Portal workspace...
        </div>
      </WorkspaceShell>
    );
  }

  if (error || !data) {
    return (
      <WorkspaceShell>
        <InlineNotice tone="error" title="Could not load dashboard">
          {error || 'Please refresh and try again.'}
        </InlineNotice>
      </WorkspaceShell>
    );
  }

  const { user, profile, documents, police, screening, badge, completion, unreadNotifications, pendingOffers } = data;
  const status: string = profile.application_status;

  const expiringDocs = (documents || []).filter((d: any) => {
    if (!d.expiry_date) return false;
    const diffDays = (new Date(d.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diffDays <= 60;
  });

  const rejectedDocs = (documents || []).filter((d: any) => d.status === 'Rejected' || d.status === 'Expired');

  const steps = [
    {
      label: tr('Profile & Nursing Credentials', 'प्रोफ़ाइल और नर्सिंग क्रेडेंशियल'),
      done: completion.step1Done && completion.step2Done && completion.step3Done && completion.step4Done && completion.step5Done,
      href: '/nurse/profile',
      icon: UserRound,
      hint: tr('Skills, Nursing Credentials, city & shift availability', 'कौशल, नर्सिंग क्रेडेंशियल, शहर और शिफ्ट उपलब्धता'),
    },
    {
      label: `${tr('Required Documents', 'ज़रूरी दस्तावेज़')} (${completion.uploadedRequiredCount}/${completion.totalRequiredDocs})`,
      done: completion.docsDone,
      href: '/nurse/documents',
      icon: FileText,
      hint: tr('ID & Address mandatory; nursing & police certificates good to have', 'पहचान और पता अनिवार्य; अन्य दस्तावेज़ वैकल्पिक'),
    },
    {
      label: tr('Police Verification Consent', 'पुलिस सत्यापन सहमति'),
      done: completion.policeDone,
      href: '/nurse/police-verification',
      icon: ShieldCheck,
      hint: police?.reference_id ? `Ref: ${police.reference_id} • ${police.status}` : tr('Quick address consent', 'पते की सहमति सबमिट करें'),
    },
    {
      label: tr('10-Question Safety Check', '10-प्रश्नों की सुरक्षा जांच'),
      done: completion.screeningDone,
      href: '/nurse/screening',
      icon: ClipboardCheck,
      hint: screening?.completed_at
        ? `${tr('Completed', 'पूर्ण')} • ${screening.knowledge_score}%`
        : tr('Short home-care safety check', 'छोटी होम-केयर सुरक्षा जांच'),
    },
  ];

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title={`${tr('Welcome', 'नमस्ते')}, ${user.full_name.split(' ')[0]}`}
          subtitle={`${tr('Application ID', 'आवेदन आईडी')}: ${profile.application_id || 'Draft'}`}
          action={<StatusBadge status={status} />}
        />

        {/* Dynamic Status Banners */}
        {status === 'Correction Required' && (
          <InlineNotice tone="warning" title="Action Required from Verification Desk">
            <p>{profile.correction_reason || 'Please review your documents and profile details requested by Admin.'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href="/nurse/documents"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 text-xs font-semibold text-white hover:bg-amber-800"
              >
                Resolve Document Issues <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/nurse/profile"
                className="inline-flex h-9 items-center rounded-lg border border-amber-300 bg-white px-3.5 text-xs font-semibold text-amber-900 hover:bg-amber-50"
              >
                Edit Profile & Resubmit
              </Link>
            </div>
          </InlineNotice>
        )}

        {status === 'Under Review' && (
          <InlineNotice tone="info" title="Application Under Human Verification">
            Your application (<span className="font-mono font-semibold">{profile.application_id}</span>) is currently being reviewed by our Admin compliance team. Core credential fields are locked during review to preserve verification integrity.
          </InlineNotice>
        )}

        {status === 'Approved' && (
          <InlineNotice tone="success" title={tr('Profile Approved — Ready for Family Matches', 'प्रोफ़ाइल स्वीकृत — परिवार मैच के लिए तैयार')}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>
                {badge?.badge_status === 'Verified'
                  ? tr(
                      `Your Maruti Dreamkits Verified Badge is active until ${badge.badge_expires_at}.`,
                      `आपका मारुति ड्रीमकिट्स वेरिफाइड बैज ${badge.badge_expires_at} तक सक्रिय है।`
                    )
                  : tr(
                      'Want to stand out to families? Get Verified with Maruti Dreamkits (Optional ₹500 assessment).',
                      'परिवारों के बीच अलग पहचान बनाएं — मारुति ड्रीमकिट्स वेरिफाइड बैज (वैकल्पिक ₹500 असेसमेंट) के लिए आवेदन करें।'
                    )}
              </p>
              <Link
                href="/nurse/verified-badge"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Award className="h-4 w-4" />
                {badge?.badge_status === 'Verified'
                  ? tr('View Verified Badge', 'वेरिफाइड बैज देखें')
                  : tr('Get Verified Badge', 'वेरिफाइड बैज पाएं')}
              </Link>
            </div>
          </InlineNotice>
        )}

        {(status === 'Rejected' || status === 'Suspended') && (
          <InlineNotice tone="error" title={`Application ${status}`}>
            {profile.admin_decision_reason || 'Please contact Maruti Dreamkits Admin support via Help & Support for clarification.'}
          </InlineNotice>
        )}

        {expiringDocs.length > 0 && (
          <InlineNotice tone="warning" title="Document Renewal Reminder">
            {expiringDocs.map((d: any) => `${d.original_name} (expires ${d.expiry_date})`).join(', ')} — please upload renewed proof before expiry to avoid interruption in duties.
          </InlineNotice>
        )}

        {rejectedDocs.length > 0 && status !== 'Correction Required' && (
          <InlineNotice tone="warning" title="Document Re-Upload Needed">
            {rejectedDocs.length} document(s) were flagged by verification staff. Open Documents & OCR to replace them.
          </InlineNotice>
        )}

        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <SurfaceCard className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Onboarding Progress</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#172B4D] tabular-nums">{completion.percent}%</p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-[#145DA0]" style={{ width: `${completion.percent}%` }} />
            </div>
          </SurfaceCard>

          <SurfaceCard className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Verified Badge</p>
            <div className="mt-2">
              <StatusBadge status={badge?.badge_status || 'Not Applied'} />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {badge?.receipt_number ? `Receipt ${badge.receipt_number}` : 'Unlocks after Profile Approval'}
            </p>
          </SurfaceCard>

          <SurfaceCard className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pending Duty Offers</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#172B4D] tabular-nums">{pendingOffers}</p>
            <Link href="/nurse/duties" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#145DA0] hover:underline">
              Open My Duties <ArrowRight className="h-3 w-3" />
            </Link>
          </SurfaceCard>

          <SurfaceCard className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Unread Alerts</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#172B4D] tabular-nums">{unreadNotifications}</p>
            <Link href="/nurse/notifications" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#145DA0] hover:underline">
              View Notifications <ArrowRight className="h-3 w-3" />
            </Link>
          </SurfaceCard>
        </div>

        {/* Onboarding Checklist + Quick Links */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SurfaceCard className="p-6 lg:col-span-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">Onboarding & Verification Checklist</h2>
                <p className="mt-0.5 text-xs text-[#4A5D75]">
                  Complete all four milestones before final submission to Admin.
                </p>
              </div>
              {status === 'Draft' || status === 'Correction Required' ? (
                <Link
                  href="/nurse/review-submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-3.5 text-xs font-semibold text-white hover:bg-[#0F487D]"
                >
                  Review & Submit
                </Link>
              ) : null}
            </div>

            <div className="mt-5 divide-y divide-slate-100">
              {steps.map((step) => {
                const Icon = step.icon;
                return (
                  <Link
                    key={step.href}
                    href={step.href}
                    className="flex items-center justify-between gap-4 py-3.5 transition-colors hover:bg-slate-50/80"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          step.done ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {step.done ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-4 w-4" />}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#172B4D]">{step.label}</p>
                        <p className="mt-0.5 text-xs text-[#4A5D75]">{step.hint}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </Link>
                );
              })}
            </div>
          </SurfaceCard>

          <div className="space-y-4 lg:col-span-4">
            <SurfaceCard className="p-5">
              <h3 className="text-sm font-bold text-[#172B4D]">{tr('Quick Links', 'त्वरित लिंक')}</h3>
              <div className="mt-3 space-y-2">
                <Link
                  href="/nurse/verified-badge"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#1BA39C]" /> {tr('Get Verified Badge', 'वेरिफाइड बैज पाएं')}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
                <Link
                  href="/nurse/duties"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <BriefcaseMedical className="h-4 w-4 text-[#145DA0]" /> {tr('Care Duty Offers', 'ड्यूटी ऑफर')}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
                <Link
                  href="/nurse/community"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-[#1BA39C]" /> {tr('Nurse Community', 'नर्स कम्युनिटी')}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
                <Link
                  href="/nurse/help"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-slate-500" /> Help & Document Guide
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
              </div>
            </SurfaceCard>

            {screening?.risk_flags?.length > 0 && (
              <SurfaceCard className="p-5">
                <div className="flex items-center gap-2 text-amber-700">
                  <AlertTriangle className="h-4 w-4" />
                  <h3 className="text-sm font-bold">Screening Advisory Notes</h3>
                </div>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#4A5D75]">
                  {screening.risk_flags.map((f: string, idx: number) => (
                    <li key={idx}>• {f}</li>
                  ))}
                </ul>
              </SurfaceCard>
            )}
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
