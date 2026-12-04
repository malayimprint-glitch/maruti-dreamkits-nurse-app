import { useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  BriefcaseMedical,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileText,
  HelpCircle,
  Loader2,
  MessageSquare,
  ShieldCheck,
  Stethoscope,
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

  const {
    user,
    profile,
    documents,
    police,
    screening,
    badge,
    completion,
    unreadNotifications,
    unreadAdminMessagesCount = 0,
    offers = [],
    pendingDutyOffersCount = 0,
    careOpportunitiesCount = 0,
    applicationsCount = 0,
    confirmedDutiesCount = 0,
    activeAssignmentsCount = 0,
    pendingCareTasksCount = 0,
    assignments = [],
    entitlement,
    subscriptionStatus = 'Nurse Free',
  } = data;
  const status: string = profile.application_status;
  const feeAmount = badge?.fee_amount ?? data.platformSettings?.verified_badge_fee_inr ?? 500;
  const activeAssignment = (assignments || []).find((a: any) => a.status === 'Active');

  // Compute Next Most Important Action prominently
  const nextAction = (() => {
    if (status === 'Correction Required') {
      return {
        tone: 'warning' as const,
        eyebrow: tr('Next Required Action', 'अगला ज़रूरी कदम'),
        title: tr('Resolve Verification Corrections & Resubmit', 'सत्यापन सुधार पूरा कर पुनः सबमिट करें'),
        desc: profile.correction_reason || 'Admin requested updates to your profile or documents.',
        href: '/nurse/documents',
        cta: tr('Fix & Resubmit', 'सुधारें और सबमिट करें'),
      };
    }
    if (activeAssignment) {
      return {
        tone: 'success' as const,
        eyebrow: tr('Active Duty In Progress', 'सक्रिय ड्यूटी चालू है'),
        title: `${activeAssignment.assignment_ref} — ${activeAssignment.duty_title || activeAssignment.care_category}`,
        desc:
          pendingCareTasksCount > 0
            ? `${pendingCareTasksCount} daily care task(s) pending today. Open Care Workspace to log tasks, vitals, and shift notes.`
            : 'Open your Care Workspace to record shift vitals, daily tasks, and handover notes.',
        href: `/nurse/assignments/${activeAssignment.id}`,
        cta: tr('Open Care Workspace', 'केयर वर्कस्पेस खोलें'),
      };
    }
    if (pendingDutyOffersCount > 0) {
      return {
        tone: 'info' as const,
        eyebrow: tr('Formal Duty Offer Waiting', 'ड्यूटी ऑफर प्रतीक्षारत'),
        title: tr(
          `You have ${pendingDutyOffersCount} formal Duty Offer(s) to review`,
          `आपके पास समीक्षा के लिए ${pendingDutyOffersCount} ड्यूटी ऑफर हैं`
        ),
        desc: 'Inspect masked shift conditions and respond before the offer expiry deadline.',
        href: '/nurse/duties?tab=applications',
        cta: tr('Review Duty Offer', 'ऑफर देखें'),
      };
    }
    if (status === 'Draft' || status === 'Incomplete') {
      if (!(completion.personalDone ?? completion.step1Done) || !(completion.professionalDone ?? completion.step2Done)) {
        return {
          tone: 'info' as const,
          eyebrow: tr('Next Onboarding Step', 'अगला ऑनबोर्डिंग चरण'),
          title: tr('Complete Your Nurse Profile & Skills', 'अपनी नर्स प्रोफ़ाइल और कौशल पूरा करें'),
          desc: `Your profile is ${completion.percent}% complete. Fill personal details, credentials, and structured skills to unlock Admin review.`,
          href: '/nurse/profile',
          cta: tr('Continue Profile', 'प्रोफ़ाइल पूरा करें'),
        };
      }
      if (!(completion.documentsDone ?? completion.docsDone)) {
        return {
          tone: 'info' as const,
          eyebrow: tr('Next Onboarding Step', 'अगला ऑनबोर्डिंग चरण'),
          title: tr('Upload Mandatory Identity & Address Proofs', 'अनिवार्य पहचान और पता दस्तावेज़ अपलोड करें'),
          desc: `${completion.uploadedRequiredCount}/${completion.totalRequiredDocs} required documents uploaded.`,
          href: '/nurse/documents',
          cta: tr('Upload Documents', 'दस्तावेज़ अपलोड करें'),
        };
      }
      if (!completion.policeDone) {
        return {
          tone: 'info' as const,
          eyebrow: tr('Next Onboarding Step', 'अगला ऑनबोर्डिंग चरण'),
          title: tr('Submit Police Verification Consent', 'पुलिस सत्यापन सहमति सबमिट करें'),
          desc: 'Complete your police background verification consent to stay ready for family placements.',
          href: '/nurse/police-verification',
          cta: tr('Open Police Check', 'पुलिस सत्यापन खोलें'),
        };
      }
      if (!completion.screeningDone) {
        return {
          tone: 'info' as const,
          eyebrow: tr('Next Onboarding Step', 'अगला ऑनबोर्डिंग चरण'),
          title: tr('Complete 10-Question Safety Check', '10-प्रश्नों की सुरक्षा जांच पूरी करें'),
          desc: 'Finish the short clinical safety and ethics assessment before final submission.',
          href: '/nurse/screening',
          cta: tr('Start Safety Check', 'सुरक्षा जांच शुरू करें'),
        };
      }
      return {
        tone: 'success' as const,
        eyebrow: tr('Ready to Submit', 'सबमिट करने के लिए तैयार'),
        title: tr('Submit Your Profile for Admin Verification', 'एडमिन सत्यापन के लिए प्रोफ़ाइल सबमिट करें'),
        desc: 'All onboarding steps are complete. Submit now so Maruti Dreamkits Admin can review and approve your profile.',
        href: '/nurse/review-submit',
        cta: tr('Review & Submit', 'समीक्षा और सबमिट'),
      };
    }
    if (status === 'Approved' && careOpportunitiesCount > 0) {
      return {
        tone: 'info' as const,
        eyebrow: tr('Recommended Next Step', 'सुझाया गया अगला कदम'),
        title: tr(
          `${careOpportunitiesCount} Eligible Home-Care Opportunity Matches Ready`,
          `${careOpportunitiesCount} उपयुक्त होम-केयर अवसर उपलब्ध हैं`
        ),
        desc: 'Browse masked care opportunities matched to your approved skills and service radius.',
        href: '/nurse/duties?tab=opportunities',
        cta: tr('Browse Opportunities', 'अवसर देखें'),
      };
    }
    return null;
  })();

  const expiringDocs = (documents || []).filter((d: any) => {
    if (!d.expiry_date) return false;
    const diffDays = (new Date(d.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diffDays <= 60;
  });

  const rejectedDocs = (documents || []).filter((d: any) =>
    ['Rejected', 'Issue Found', 'Expired'].includes(d.status)
  );

  const steps = [
    {
      label: tr('1. Personal Information', '1. व्यक्तिगत जानकारी'),
      done: completion.personalDone ?? completion.step1Done,
      href: '/nurse/profile',
      icon: UserRound,
      hint: tr('Legal name, DOB, address, profile photo & preferred language', 'नाम, जन्मतिथि, पता, फोटो और भाषा'),
    },
    {
      label: tr('2. Professional Credentials & References', '2. प्रोफेशनल क्रेडेंशियल और संदर्भ'),
      done: completion.professionalDone ?? (completion.step2Done && completion.step5Done),
      href: '/nurse/profile',
      icon: Stethoscope,
      hint: tr('Qualification, council registration, experience & work references', 'योग्यता, पंजीकरण, अनुभव और कार्य संदर्भ'),
    },
    {
      label: tr('3. Clinical Skills & Work Preferences', '3. क्लिनिकल कौशल और कार्य प्राथमिकताएं'),
      done: (completion.skillsDone ?? completion.step3Done) && (completion.workPrefsDone ?? completion.step4Done),
      href: '/nurse/profile',
      icon: ClipboardCheck,
      hint: tr('Structured skills with experience evidence, shifts & travel radius', 'कौशल, अनुभव प्रमाण, शिफ्ट और सेवा क्षेत्र'),
    },
    {
      label: `${tr('4. Required Documents', '4. ज़रूरी दस्तावेज़')} (${completion.uploadedRequiredCount}/${completion.totalRequiredDocs})`,
      done: completion.documentsDone ?? completion.docsDone,
      href: '/nurse/documents',
      icon: FileText,
      hint: tr('Govt Photo ID & Address Proof mandatory; nursing & police certificates good to have', 'पहचान और पता अनिवार्य; अन्य दस्तावेज़ वैकल्पिक'),
    },
    {
      label: tr('5. Police Verification & 10-Question Safety Check', '5. पुलिस सत्यापन और 10-प्रश्नों की सुरक्षा जांच'),
      done: completion.policeDone && completion.screeningDone,
      href: completion.policeDone ? '/nurse/screening' : '/nurse/police-verification',
      icon: ShieldCheck,
      hint: screening?.completed_at
        ? `${tr('Safety Check', 'सुरक्षा जांच')}: ${screening.knowledge_score}% • Police: ${police?.status || 'Not Started'}`
        : `Police: ${police?.status || 'Not Started'} • ${tr('Complete 10-question check', '10-प्रश्नों की जांच पूरी करें')}`,
    },
    {
      label: `${tr('6. Profile Submission Status', '6. प्रोफ़ाइल सबमिशन स्थिति')} (${status})`,
      done: ['Submitted', 'Under Review', 'Approved'].includes(status),
      href: '/nurse/review-submit',
      icon: FileCheck2,
      hint:
        status === 'Approved'
          ? tr('Profile approved by Maruti Dreamkits Admin', 'प्रोफ़ाइल एडमिन द्वारा स्वीकृत')
          : tr('Review checklist and submit for Admin verification', 'चेकलिस्ट देखें और सत्यापन के लिए सबमिट करें'),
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

        {/* Prominent Next Most Important Action Card */}
        {nextAction && (
          <SurfaceCard className="border-[#145DA0]/30 bg-gradient-to-r from-[#F0F7FC] to-white p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#145DA0]">
                  {nextAction.eyebrow}
                </p>
                <h2 className="text-base font-bold text-[#172B4D]">{nextAction.title}</h2>
                <p className="text-xs leading-relaxed text-[#4A5D75]">{nextAction.desc}</p>
              </div>
              <Link
                href={nextAction.href}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#145DA0] px-5 text-xs font-semibold text-white hover:bg-[#0F487D]"
              >
                {nextAction.cta} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </SurfaceCard>
        )}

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

        {(status === 'Submitted' || status === 'Under Review') && (
          <InlineNotice tone="info" title="Application Under Human Verification">
            Your application (<span className="font-mono font-semibold">{profile.application_id}</span>) is currently{' '}
            <strong>{status}</strong> and queued with our Clinical Verification Team. Core credential fields are locked during review to preserve verification integrity.
          </InlineNotice>
        )}

        {Boolean(profile.re_review_required) && profile.re_review_reason && (
          <InlineNotice tone="warning" title="Re-Review In Progress">
            {profile.re_review_reason}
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
                      `Want to stand out to families? Get Verified with Maruti Dreamkits (Optional ₹${feeAmount} assessment).`,
                      `परिवारों के बीच अलग पहचान बनाएं — मारुति ड्रीमकिट्स वेरिफाइड बैज (वैकल्पिक ₹${feeAmount} असेसमेंट) के लिए आवेदन करें।`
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

        {/* Clear Separation: Profile Approval vs Verified Badge vs Subscription Status */}
        <SurfaceCard className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:divide-x sm:divide-slate-200">
            <div className="flex items-center justify-between gap-2 sm:pr-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Profile Approval</p>
                <p className="mt-0.5 text-xs text-[#4A5D75]">Free portal registration & verification</p>
              </div>
              <StatusBadge status={status} />
            </div>
            <div className="flex items-center justify-between gap-2 sm:px-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Verified Badge</p>
                <p className="mt-0.5 text-xs text-[#4A5D75]">Optional practical assessment</p>
              </div>
              <StatusBadge status={badge?.badge_status || 'Not Available'} />
            </div>
            <div className="flex items-center justify-between gap-2 sm:pl-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Subscription Plan</p>
                <p className="mt-0.5 text-xs text-[#4A5D75]">
                  {entitlement
                    ? entitlement.monthlyLimit < 0
                      ? `${entitlement.usedThisMonth} applied this month (Unlimited)`
                      : `${entitlement.remainingThisMonth}/${entitlement.monthlyLimit} applications left • resets ${entitlement.resetsOnLabel}`
                    : 'Nurse marketplace access tier'}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center rounded-md border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                {entitlement?.planName || subscriptionStatus}
              </span>
            </div>
          </div>
        </SurfaceCard>

        {/* Onsurity-Style Soft Pastel 6-Card Functional Grid */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
          <Link
            href="/nurse/profile"
            className="flex min-h-[144px] flex-col justify-between rounded-3xl bg-[#EDF4FF] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#172B4D]">
                  {tr('My Profile', 'मेरी प्रोफ़ाइल')}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-[#145DA0] tabular-nums">
                  {completion.percent}%
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DCEBFF] text-[#145DA0]">
                <UserRound className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-3 space-y-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                <div className="h-full rounded-full bg-[#145DA0]" style={{ width: `${completion.percent}%` }} />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#145DA0]">
                {tr('Update profile', 'अपडेट करें')} <ArrowRight className="h-3 w-3" />
              </span>
            </div>
          </Link>

          <Link
            href="/nurse/documents"
            className="flex min-h-[144px] flex-col justify-between rounded-3xl bg-[#EEF7EA] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#172B4D]">
                  {tr('Verification', 'सत्यापन')}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#2F6B2F]">
                  {profile.verification_status || 'Pending'} • Police: {police?.status || 'Not Started'}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D7EED0] text-[#2F6B2F]">
                <ShieldCheck className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#2F6B2F]">
              {tr('Docs & checks', 'दस्तावेज़ देखें')} <ArrowRight className="h-3 w-3" />
            </span>
          </Link>

          <Link
            href="/nurse/duties?tab=opportunities"
            className="flex min-h-[144px] flex-col justify-between rounded-3xl bg-[#E6F7F5] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#172B4D]">
                  {tr('Care Opportunities', 'केयर अवसर')}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-[#0F766E] tabular-nums">
                  {careOpportunitiesCount}
                </p>
                <p className="text-[11px] font-medium text-teal-800">
                  {status === 'Approved' ? tr('Eligible matches', 'उपयुक्त अवसर') : tr('Unlocks on approval', 'स्वीकृति के बाद')}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#CCEFE9] text-[#0F766E]">
                <BriefcaseMedical className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0F766E]">
              {tr('Browse opportunities', 'अवसर देखें')} <ArrowRight className="h-3 w-3" />
            </span>
          </Link>

          <Link
            href="/nurse/duties?tab=applications"
            className="flex min-h-[144px] flex-col justify-between rounded-3xl bg-[#FFF5E8] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#172B4D]">
                  {tr('My Applications', 'मेरे आवेदन')}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-[#B45309] tabular-nums">
                  {applicationsCount}
                </p>
                <p className="text-[11px] font-medium text-amber-800">
                  {entitlement
                    ? entitlement.monthlyLimit < 0
                      ? 'Unlimited monthly quota'
                      : `${entitlement.remainingThisMonth} of ${entitlement.monthlyLimit} left this month`
                    : `${data.pendingOffers || 0} active`}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FDE6C4] text-[#B45309]">
                <FileCheck2 className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#B45309]">
              {tr('Track applications', 'स्थिति देखें')} <ArrowRight className="h-3 w-3" />
            </span>
          </Link>

          <Link
            href="/nurse/assignments"
            className="flex min-h-[144px] flex-col justify-between rounded-3xl bg-[#F2EEFF] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#172B4D]">
                  {tr('My Duties', 'मेरी ड्यूटी')}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-[#5B21B6] tabular-nums">
                  {confirmedDutiesCount}
                </p>
                <p className="text-[11px] font-medium text-purple-800">
                  {activeAssignmentsCount > 0
                    ? `${activeAssignmentsCount} active • ${pendingCareTasksCount} pending task(s)`
                    : 'Admin-confirmed duties'}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E4DAFF] text-[#5B21B6]">
                <CalendarCheck2 className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#5B21B6]">
              {activeAssignmentsCount > 0 ? tr('Open Care Workspace', 'वर्कस्पेस खोलें') : tr('View assignments', 'असाइनमेंट देखें')}{' '}
              <ArrowRight className="h-3 w-3" />
            </span>
          </Link>

          <Link
            href="/nurse/notifications"
            className="flex min-h-[144px] flex-col justify-between rounded-3xl bg-[#EEF1FF] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#172B4D]">
                  {tr('Alerts', 'सूचनाएं')}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-[#145DA0] tabular-nums">
                  {unreadNotifications + unreadAdminMessagesCount}
                </p>
                <p className="text-[11px] font-medium text-[#145DA0]">
                  {unreadAdminMessagesCount > 0 ? `${unreadAdminMessagesCount} Admin message(s)` : 'Portal updates'}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DCE2FF] text-[#145DA0]">
                <Bell className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#145DA0]">
              {tr('Open alerts', 'देखें')} <ArrowRight className="h-3 w-3" />
            </span>
          </Link>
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
              {status === 'Draft' || status === 'Incomplete' || status === 'Correction Required' ? (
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
                    key={step.label}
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
                  href="/nurse/duties?tab=opportunities"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <BriefcaseMedical className="h-4 w-4 text-[#145DA0]" /> {tr('Care Marketplace & Applications', 'केयर मार्केटप्लेस और आवेदन')}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
                <Link
                  href="/nurse/assignments"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <Stethoscope className="h-4 w-4 text-[#5B21B6]" /> {tr('My Duties & Care Workspace', 'मेरी ड्यूटी और केयर वर्कस्पेस')}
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
                    <HelpCircle className="h-4 w-4 text-[#145DA0]" /> {tr('Support & Helpdesk', 'सहायता और हेल्पडेस्क')}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
              </div>
            </SurfaceCard>

            <SurfaceCard className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#172B4D]">
                  {tr('Recent Applications & Offers', 'हाल के आवेदन और ऑफर')}
                </h3>
                <Link href="/nurse/duties?tab=applications" className="text-xs font-semibold text-[#145DA0] hover:underline">
                  View all
                </Link>
              </div>
              {offers.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-slate-200 p-3.5 text-center text-xs text-slate-500">
                  No applications or duty offers yet. Once your profile is Approved, browse Care Opportunities to express interest.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {offers.slice(0, 3).map((app: any) => (
                    <div key={app.id} className="py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#1BA39C]">{app.duty_code}</span>
                        <StatusBadge status={app.status} />
                      </div>
                      <p className="mt-1 font-semibold text-[#172B4D]">{app.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {app.locality}, {app.city} • Updated {new Date(app.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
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
