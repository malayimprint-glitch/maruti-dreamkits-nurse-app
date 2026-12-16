import { useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  BriefcaseMedical,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileText,
  Gift,
  HelpCircle,
  Info,
  Loader2,
  MessageSquare,
  Share2,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, ModalSheet, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { GstPriceBreakdownStrip, Rule46TaxInvoiceCard } from '@/components/GstInvoiceCard';
import { apiRequest } from '@/lib/api';
import { ENABLE_EXTRAS } from '@/lib/features';
import { useLanguage } from '@/context/language-context';

export function NurseDashboardPage() {
  const { tr } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeModal, setActiveModal] = useState<'readiness' | 'verification' | 'plan' | 'achievements' | null>(null);
  const [showProInvoice, setShowProInvoice] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState<any>(null);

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
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-[#4A5A52]">
          <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" />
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
    documents = [],
    nurseSkills = [],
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
    phase7,
  } = data;
  const status: string = profile.application_status;
  const feeAmount = badge?.fee_amount ?? data.platformSettings?.verified_badge_fee_inr ?? 500;
  const activeAssignment = (assignments || []).find((a: any) => a.status === 'Active');

  const verifiedSkillsCount = (nurseSkills || []).filter((s: any) =>
    ['Approved', 'Verified', 'Competency Confirmed'].includes(s.assessment_status)
  ).length;
  const totalSkillsCount = (nurseSkills || []).length;
  const clinicalSkillSummary =
    totalSkillsCount === 0
      ? 'Not Declared'
      : verifiedSkillsCount === totalSkillsCount
        ? 'Clinical Verified'
        : verifiedSkillsCount > 0
          ? `${verifiedSkillsCount}/${totalSkillsCount} Verified`
          : 'Self-Declared';

  // 4-Step Verification Readiness Progress (Exact Launch Onboarding Model)
  const readinessSteps = [
    {
      num: 1,
      title: tr('Basic Profile & Locality', 'मूल प्रोफ़ाइल और क्षेत्र'),
      detail:
        profile.city || profile.locality
          ? `${[profile.locality, profile.city].filter(Boolean).join(', ')}${profile.qualification ? ` · ${profile.qualification}` : ''}`
          : tr('Name, city/locality & qualification', 'नाम, शहर/क्षेत्र और योग्यता'),
      done: Boolean((completion.personalDone ?? completion.step1Done) && (profile.city || profile.locality || completion.professionalDone)),
      href: '/nurse/profile',
      icon: UserRound,
    },
    {
      num: 2,
      title: tr('ID & Nursing Council Documents', 'पहचान और नर्सिंग काउंसिल दस्तावेज़'),
      detail: `${completion.uploadedRequiredCount ?? 0}/${completion.totalRequiredDocs ?? 2} ${tr('mandatory docs uploaded', 'अनिवार्य दस्तावेज़ अपलोड')}`,
      done: Boolean(completion.documentsDone ?? completion.docsDone),
      href: '/nurse/documents',
      icon: FileText,
    },
    {
      num: 3,
      title: tr('Police Verification Details', 'पुलिस सत्यापन विवरण'),
      detail: police?.status
        ? `${tr('Status', 'स्थिति')}: ${police.status}`
        : tr('Consent & background details', 'सहमति और पृष्ठभूमि विवरण'),
      done: Boolean(completion.policeDone),
      href: '/nurse/police-verification',
      icon: ShieldCheck,
    },
    {
      num: 4,
      title: tr('Clinical Safety Check', 'क्लिनिकल सुरक्षा जांच'),
      detail: screening?.completed_at
        ? `${tr('Score', 'स्कोर')}: ${screening.knowledge_score ?? 0}%`
        : tr('10-question patient safety check', '10-प्रश्नों की रोगी सुरक्षा जांच'),
      done: Boolean(completion.screeningDone),
      href: '/nurse/screening',
      icon: ClipboardCheck,
    },
  ];

  const completedReadinessCount = readinessSteps.filter((s) => s.done).length;
  const readinessPercent = Math.round((completedReadinessCount / readinessSteps.length) * 100);
  const firstMissingStep = readinessSteps.find((s) => !s.done);

  const continueNextAction = (() => {
    if (status === 'Correction Required') {
      return {
        href: '/nurse/documents',
        label: tr('Resolve Requested Corrections', 'सुधार पूरा करें'),
        helper: profile.correction_reason || tr('Admin requested updates to your profile or documents.', 'एडमिन ने आपके दस्तावेज़ या प्रोफ़ाइल में सुधार मांगा है।'),
      };
    }
    if (firstMissingStep) {
      return {
        href: firstMissingStep.href,
        label: `${tr('Continue Next Step', 'अगला चरण जारी रखें')}: ${firstMissingStep.title}`,
        helper: tr(
          `Step ${firstMissingStep.num} of 4 — complete this to unlock verification review.`,
          `चरण ${firstMissingStep.num} / 4 — सत्यापन समीक्षा अनलॉक करने के लिए इसे पूरा करें।`
        ),
      };
    }
    if (status === 'Draft' || status === 'Incomplete') {
      return {
        href: '/nurse/review-submit',
        label: tr('Submit Profile for Verification', 'सत्यापन के लिए प्रोफ़ाइल सबमिट करें'),
        helper: tr('All 4 readiness steps are complete. Submit now for Maruti Dreamkits Admin review.', 'सभी 4 चरण पूरे हो गए हैं। अब एडमिन समीक्षा के लिए सबमिट करें।'),
      };
    }
    if (status === 'Approved') {
      return {
        href: activeAssignment ? `/nurse/assignments/${activeAssignment.id}` : '/nurse/duties?tab=opportunities',
        label: activeAssignment
          ? tr('Open Active Duty Workspace', 'सक्रिय ड्यूटी वर्कस्पेस खोलें')
          : tr('Browse Shift Opportunities', 'शिफ्ट अवसर देखें'),
        helper: activeAssignment
          ? `${activeAssignment.assignment_ref} · ${pendingCareTasksCount} ${tr('task(s) pending today', 'कार्य आज लंबित')}`
          : tr('Your profile is verified and ready to apply for matched homecare shifts.', 'आपकी प्रोफ़ाइल स्वीकृत है और शिफ्ट के लिए आवेदन करने के लिए तैयार है।'),
      };
    }
    return {
      href: '/nurse/review-submit',
      label: tr('View Submission Status', 'सबमिशन स्थिति देखें'),
      helper: tr('Your application is currently with our verification team.', 'आपका आवेदन हमारी सत्यापन टीम के पास समीक्षा में है।'),
    };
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
        ? `${tr('Safety Check', 'सुरक्षा जांच')}: ${screening.knowledge_score}% · Police: ${police?.status || 'Not Started'}`
        : `Police: ${police?.status || 'Not Started'} · ${tr('Complete 10-question check', '10-प्रश्नों की जांच पूरी करें')}`,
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
      <div className="space-y-5">
        <SectionHeader
          title={`${tr('Welcome', 'नमस्ते')}, ${user.full_name.split(' ')[0]}`}
          subtitle={`${tr('Application ID', 'आवेदन आईडी')}: ${profile.application_id || 'Draft'}`}
          action={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveModal('readiness')}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#D4E2D7] bg-white px-3 text-xs font-semibold text-[#214C38] hover:bg-[#E4F1E7] cursor-pointer whitespace-nowrap"
              >
                <Info className="h-3.5 w-3.5" />
                {tr('5 Statuses', '5 स्थितियां')}
              </button>
              <StatusBadge status={status} />
            </div>
          }
        />

        {/* Prominent 4-Step Verification Readiness Card (Primary Focal Anchor) */}
        <SurfaceCard className="border-[#C5DEC9] bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#214C38]">
                {tr('Verification Readiness', 'सत्यापन तैयारी')}
              </p>
              <h2 className="font-display text-lg font-bold text-[#29332D] sm:text-xl">
                {completedReadinessCount === 4
                  ? tr('All 4 Readiness Steps Complete', 'सभी 4 सत्यापन चरण पूरे हो गए')
                  : tr(
                      `${completedReadinessCount} of 4 Steps Complete`,
                      `4 में से ${completedReadinessCount} चरण पूरे हुए`
                    )}
              </h2>
              <p className="text-xs leading-relaxed text-[#4A5A52]">{continueNextAction.helper}</p>
            </div>
            <div className="flex items-baseline gap-2 sm:flex-col sm:items-end">
              <span className="font-mono text-2xl font-extrabold text-[#214C38] tabular-nums">
                {readinessPercent}%
              </span>
              <span className="text-xs text-[#5A6C62] tabular-nums">
                {completedReadinessCount}/4 {tr('done', 'पूर्ण')}
              </span>
            </div>
          </div>

          {/* Clean Progress Bar */}
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#E4F1E7]">
            <div
              className="h-full rounded-full bg-[#214C38] transition-all duration-300"
              style={{ width: `${Math.max(readinessPercent, 4)}%` }}
            />
          </div>

          {/* 4 Step Tiles */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {readinessSteps.map((step) => {
              const Icon = step.icon;
              const isNext = firstMissingStep?.num === step.num;
              return (
                <Link
                  key={step.num}
                  href={step.href}
                  className={`flex min-h-[76px] items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                    step.done
                      ? 'border-[#C5DEC9] bg-[#E4F1E7]/55 hover:bg-[#E4F1E7]'
                      : isNext
                        ? 'border-[#214C38] bg-[#F8F7F1] hover:bg-[#E4F1E7]/40'
                        : 'border-[#DCE8DF] bg-[#F8F7F1]/70 hover:bg-[#F8F7F1]'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      step.done
                        ? 'bg-[#214C38] text-white'
                        : isNext
                          ? 'bg-[#E4F1E7] text-[#214C38]'
                          : 'bg-white text-[#5A6C62] border border-[#DCE8DF]'
                    }`}
                  >
                    {step.done ? <CheckCircle2 className="h-4.5 w-4.5" /> : <Icon className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] font-bold text-[#214C38] tabular-nums">
                        {tr(`Step ${step.num}`, `चरण ${step.num}`)}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          step.done ? 'text-[#214C38]' : isNext ? 'text-amber-800' : 'text-[#5A6C62]'
                        }`}
                      >
                        {step.done
                          ? tr('Done', 'पूर्ण')
                          : isNext
                            ? tr('Next', 'अगला')
                            : tr('Pending', 'बाकी')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-bold leading-snug text-[#29332D]">{step.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#4A5A52]">{step.detail}</p>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Single Primary CTA Bar */}
          <div className="mt-4 flex flex-col gap-2.5 border-t border-[#EDF2EE] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5A52]">
              {pendingDutyOffersCount > 0 && (
                <Link
                  href="/nurse/duties?tab=applications"
                  className="font-bold text-[#214C38] underline underline-offset-4"
                >
                  {pendingDutyOffersCount} {tr('formal duty offer waiting', 'ड्यूटी ऑफर प्रतीक्षारत')}
                </Link>
              )}
              {activeAssignment && status !== 'Approved' && (
                <Link
                  href={`/nurse/assignments/${activeAssignment.id}`}
                  className="font-bold text-[#214C38] underline underline-offset-4"
                >
                  {tr('Open Active Shift Workspace', 'सक्रिय शिफ्ट वर्कस्पेस खोलें')}
                </Link>
              )}
              {!pendingDutyOffersCount && (
                <span>
                  {tr(
                    'All KYC files stay private in Mumbai (ap-south-1) storage.',
                    'सभी KYC दस्तावेज़ मुंबई (ap-south-1) में सुरक्षित रहते हैं।'
                  )}
                </span>
              )}
            </div>

            <Link
              href={continueNextAction.href}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#214C38] px-5 text-sm font-bold text-white transition-colors hover:bg-[#193B2B] active:scale-[0.99] sm:w-auto sm:shrink-0"
            >
              <span className="truncate">{continueNextAction.label}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </SurfaceCard>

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
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 text-xs font-semibold text-white hover:bg-[#193B2B]"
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

        {/* Clear 5-Status Governance Strip (Never conflates completion with clinical competency) */}
        <SurfaceCard className="p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A5A52]">
              {tr('Your 5 Independent Portal Statuses', 'आपकी 5 स्वतंत्र पोर्टल स्थितियां')}
            </p>
            <button
              type="button"
              onClick={() => setActiveModal('readiness')}
              className="text-xs font-semibold text-[#214C38] hover:underline"
            >
              {tr('What each status means →', 'विवरण देखें →')}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => setActiveModal('readiness')}
              className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-2.5 text-left transition-colors hover:border-[#8EAA91]"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A6C62]">1. Profile Form</p>
              <p className="mt-1 font-mono text-base font-extrabold text-[#214C38] tabular-nums">{completion.percent}%</p>
              <p className="text-[10px] text-[#5A6C62]">Data completeness only</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('readiness')}
              className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-2.5 text-left transition-colors hover:border-[#8EAA91]"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A6C62]">2. Profile Approval</p>
              <div className="mt-1">
                <StatusBadge status={status} />
              </div>
              <p className="mt-1 text-[10px] text-[#5A6C62]">Free Admin review</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('verification')}
              className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-2.5 text-left transition-colors hover:border-[#8EAA91]"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A6C62]">3. Clinical Skills</p>
              <p className="mt-1 text-xs font-bold text-[#29332D]">{clinicalSkillSummary}</p>
              <p className="mt-0.5 text-[10px] text-[#5A6C62]">Reviewed separately</p>
            </button>

            <Link
              href="/nurse/verified-badge"
              className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-2.5 text-left transition-colors hover:border-[#8EAA91]"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A6C62]">4. Verified Badge</p>
              <div className="mt-1">
                <StatusBadge status={badge?.badge_status || 'Not Available'} />
              </div>
              <p className="mt-1 text-[10px] text-[#5A6C62]">Optional ₹{feeAmount} (Incl. 18% GST)</p>
            </Link>

            <button
              type="button"
              onClick={() => setActiveModal('plan')}
              className="col-span-2 rounded-xl border border-[#DCE8DF] bg-[#E4F1E7]/50 p-2.5 text-left transition-colors hover:border-[#214C38] sm:col-span-1"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#214C38]">5. Subscription</p>
              <p className="mt-1 text-xs font-extrabold text-[#214C38]">{entitlement?.planName || subscriptionStatus}</p>
              <p className="mt-0.5 text-[10px] text-[#4A5A52]">
                {entitlement
                  ? entitlement.monthlyLimit < 0
                    ? `${entitlement.usedThisMonth} applied (Unlimited)`
                    : `${entitlement.remainingThisMonth}/${entitlement.monthlyLimit} left • ${entitlement.resetsOnLabel}`
                  : 'Marketplace tier'}
              </p>
            </button>
          </div>
        </SurfaceCard>

        {/* Compact Mobile-First 6-Card Functional Grid (Forest Green / Sage / Mint / Warm Ivory Palette) */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Link
            href="/nurse/profile"
            className="flex min-h-[136px] flex-col justify-between rounded-2xl border border-[#D4E2D7] bg-[#E4F1E7] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#29332D]">
                  {tr('My Profile', 'मेरी प्रोफ़ाइल')}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-[#214C38] tabular-nums">
                  {completion.percent}%
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#214C38] shadow-xs">
                <UserRound className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-3 space-y-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                <div className="h-full rounded-full bg-[#214C38]" style={{ width: `${completion.percent}%` }} />
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#214C38]">
                {tr('Update profile', 'अपडेट करें')} <ArrowRight className="h-3 w-3" />
              </span>
            </div>
          </Link>

          <Link
            href="/nurse/documents"
            className="flex min-h-[136px] flex-col justify-between rounded-2xl border border-[#D4E2D7] bg-[#F2F7F3] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#29332D]">
                  {tr('Verification', 'सत्यापन')}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#214C38]">
                  {completion.uploadedRequiredCount}/{completion.totalRequiredDocs} Docs • Police: {police?.status || 'Not Started'}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E4F1E7] text-[#214C38]">
                <ShieldCheck className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#214C38]">
              {tr('Docs & checks', 'दस्तावेज़ देखें')} <ArrowRight className="h-3 w-3" />
            </span>
          </Link>

          <Link
            href="/nurse/duties?tab=opportunities"
            className="flex min-h-[136px] flex-col justify-between rounded-2xl border border-[#CFE4DC] bg-[#E7F4EF] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#29332D]">
                  {tr('Opportunities', 'केयर अवसर')}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-[#1E5641] tabular-nums">
                  {careOpportunitiesCount}
                </p>
                <p className="text-[11px] font-medium text-[#214C38]">
                  {status === 'Approved' ? tr('Eligible matches', 'उपयुक्त अवसर') : tr('Unlocks on approval', 'स्वीकृति के बाद')}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#214C38] shadow-xs">
                <BriefcaseMedical className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#214C38]">
              {tr('Browse', 'अवसर देखें')} <ArrowRight className="h-3 w-3" />
            </span>
          </Link>

          <Link
            href="/nurse/duties?tab=applications"
            className="flex min-h-[136px] flex-col justify-between rounded-2xl border border-[#EADBC8] bg-[#FCF4E8] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#29332D]">
                  {tr('Applications', 'मेरे आवेदन')}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-[#9A5210] tabular-nums">
                  {applicationsCount}
                </p>
                <p className="text-[11px] font-medium text-[#8B4C12]">
                  {entitlement
                    ? entitlement.monthlyLimit < 0
                      ? 'Unlimited quota'
                      : `${entitlement.remainingThisMonth}/${entitlement.monthlyLimit} left`
                    : `${data.pendingOffers || 0} active`}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#9A5210] shadow-xs">
                <FileCheck2 className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#9A5210]">
              {tr('Track status', 'स्थिति देखें')} <ArrowRight className="h-3 w-3" />
            </span>
          </Link>

          <Link
            href="/nurse/assignments"
            className="flex min-h-[136px] flex-col justify-between rounded-2xl border border-[#214C38]/20 bg-[#214C38] p-4 text-white transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-white">
                  {tr('My Duties', 'मेरी ड्यूटी')}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-[#E4F1E7] tabular-nums">
                  {confirmedDutiesCount}
                </p>
                <p className="text-[11px] font-medium text-[#C5DEC9]">
                  {activeAssignmentsCount > 0
                    ? `${activeAssignmentsCount} active • ${pendingCareTasksCount} task(s)`
                    : 'Confirmed assignments'}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[#E4F1E7]">
                <CalendarCheck2 className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#214C38]">
              {activeAssignmentsCount > 0 ? tr('Care Workspace', 'वर्कस्पेस खोलें') : tr('View duties', 'ड्यूटी देखें')}{' '}
              <ArrowRight className="h-3 w-3" />
            </span>
          </Link>

          <Link
            href="/nurse/notifications"
            className="flex min-h-[136px] flex-col justify-between rounded-2xl border border-[#DCE4DC] bg-[#F8F7F1] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#29332D]">
                  {tr('Alerts', 'सूचनाएं')}
                </p>
                <p className="mt-0.5 font-mono text-xl font-extrabold text-[#214C38] tabular-nums">
                  {unreadNotifications + unreadAdminMessagesCount}
                </p>
                <p className="text-[11px] font-medium text-[#4A5A52]">
                  {unreadAdminMessagesCount > 0 ? `${unreadAdminMessagesCount} Admin message(s)` : 'Portal updates'}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E4F1E7] text-[#214C38]">
                <Bell className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#214C38]">
              {tr('Open alerts', 'देखें')} <ArrowRight className="h-3 w-3" />
            </span>
          </Link>
        </div>

        {/* Phase 7: Compact Availability, DreamCare Rewards, Referrals, Learning & Achievements Strip */}
        {ENABLE_EXTRAS && phase7 && (
          <SurfaceCard className="p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A5A52]">
                {tr('Availability, Rewards & Growth', 'उपलब्धता, रिवॉर्ड्स और लर्निंग')}
              </p>
              <Link href="/nurse/availability" className="text-xs font-semibold text-[#214C38] hover:underline">
                {tr('Manage availability →', 'उपलब्धता अपडेट करें →')}
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              <Link
                href="/nurse/availability"
                className="flex flex-col justify-between rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3 transition-colors hover:border-[#214C38]/50"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-[#29332D]">{tr('My Availability', 'मेरी उपलब्धता')}</span>
                  <CalendarClock className="h-4 w-4 text-[#214C38]" />
                </div>
                <div className="mt-2">
                  <StatusBadge status={phase7.availability?.status || 'Temporarily Unavailable'} />
                </div>
                <p className="mt-1.5 text-[10px] text-[#5A6C62]">
                  {phase7.availability?.updated_at
                    ? `Updated ${new Date(phase7.availability.updated_at).toLocaleDateString()}`
                    : 'Tap to confirm schedule'}
                </p>
              </Link>

              <Link
                href="/nurse/rewards"
                className="flex flex-col justify-between rounded-xl border border-[#DCE8DF] bg-[#E4F1E7]/50 p-3 transition-colors hover:border-[#214C38]/50"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-[#29332D]">{tr('DreamCare Rewards', 'ड्रीमकेयर रिवॉर्ड्स')}</span>
                  <Gift className="h-4 w-4 text-[#214C38]" />
                </div>
                <p className="mt-2 font-mono text-lg font-extrabold text-[#214C38] tabular-nums">
                  {phase7.rewards?.approvedPoints ?? 0} <span className="text-[11px] font-semibold">pts</span>
                </p>
                <p className="mt-0.5 text-[10px] text-[#4A5A52]">
                  {phase7.rewards?.pendingPoints > 0
                    ? `${phase7.rewards.pendingPoints} pts pending review`
                    : phase7.rewards?.activeCycle?.title || 'Bi-monthly cycle'}
                </p>
              </Link>

              <Link
                href="/nurse/referrals"
                className="flex flex-col justify-between rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3 transition-colors hover:border-[#214C38]/50"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-[#29332D]">{tr('Referrals', 'रेफरल')}</span>
                  <Share2 className="h-4 w-4 text-[#214C38]" />
                </div>
                <p className="mt-2 font-mono text-sm font-extrabold text-[#214C38] truncate">
                  {phase7.referrals?.referralCode || tr('On Approval', 'स्वीकृति पर')}
                </p>
                <p className="mt-0.5 text-[10px] text-[#5A6C62]">
                  {phase7.referrals?.totalReferred ?? 0} referred • {phase7.referrals?.eligibleCount ?? 0} verified
                </p>
              </Link>

              <Link
                href="/nurse/learning"
                className="flex flex-col justify-between rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3 transition-colors hover:border-[#214C38]/50"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-[#29332D]">{tr('Learning Centre', 'लर्निंग सेंटर')}</span>
                  <BookOpen className="h-4 w-4 text-[#214C38]" />
                </div>
                <p className="mt-2 font-mono text-lg font-extrabold text-[#214C38] tabular-nums">
                  {phase7.learning?.completedModules ?? 0}/{phase7.learning?.totalModules ?? 0}
                </p>
                <p className="mt-0.5 text-[10px] text-[#5A6C62]">Short practical guides</p>
              </Link>

              <button
                type="button"
                onClick={() => setActiveModal('achievements')}
                className="col-span-2 flex flex-col justify-between rounded-xl border border-[#EADBC8] bg-[#FCF4E8]/70 p-3 text-left transition-colors hover:border-amber-600/40 sm:col-span-1 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-[#29332D]">{tr('Achievements', 'उपलब्धियां')}</span>
                  <Sparkles className="h-4 w-4 text-amber-700" />
                </div>
                <p className="mt-2 font-mono text-lg font-extrabold text-amber-800 tabular-nums">
                  {(phase7.recentAchievements || []).length}
                </p>
                <p className="mt-0.5 text-[10px] text-amber-900/80">Tap to view recent</p>
              </button>
            </div>
          </SurfaceCard>
        )}

        {/* Onboarding Checklist + Quick Links */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <SurfaceCard className="p-5 lg:col-span-8">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#29332D]">Onboarding & Verification Checklist</h2>
                <p className="mt-0.5 text-xs text-[#4A5A52]">
                  Complete all milestones before final submission to Maruti Dreamkits Admin.
                </p>
              </div>
              {status === 'Draft' || status === 'Incomplete' || status === 'Correction Required' ? (
                <Link
                  href="/nurse/review-submit"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#214C38] px-3.5 text-xs font-semibold text-white hover:bg-[#193B2B]"
                >
                  Review & Submit
                </Link>
              ) : null}
            </div>

            <div className="mt-4 divide-y divide-[#EDF2EE]">
              {steps.map((step) => {
                const Icon = step.icon;
                return (
                  <Link
                    key={step.label}
                    href={step.href}
                    className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-[#F8F7F1]"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          step.done ? 'bg-[#E4F1E7] text-[#214C38]' : 'bg-[#F2F4F0] text-[#5A6C62]'
                        }`}
                      >
                        {step.done ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-4 w-4" />}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#29332D]">{step.label}</p>
                        <p className="mt-0.5 text-xs text-[#4A5A52]">{step.hint}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#8EAA91]" />
                  </Link>
                );
              })}
            </div>
          </SurfaceCard>

          <div className="space-y-4 lg:col-span-4">
            <SurfaceCard className="p-5">
              <h3 className="text-sm font-bold text-[#29332D]">{tr('Quick Actions', 'त्वरित लिंक')}</h3>
              <div className="mt-3 space-y-2">
                <Link
                  href="/nurse/verified-badge"
                  className="flex items-center justify-between rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm font-semibold text-[#29332D] hover:bg-[#F8F7F1]"
                >
                  <span className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#214C38]" /> {tr('Get Verified Badge', 'वेरिफाइड बैज पाएं')}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#8EAA91]" />
                </Link>
                <Link
                  href="/nurse/duties?tab=opportunities"
                  className="flex items-center justify-between rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm font-semibold text-[#29332D] hover:bg-[#F8F7F1]"
                >
                  <span className="flex items-center gap-2">
                    <BriefcaseMedical className="h-4 w-4 text-[#214C38]" /> {tr('Care Opportunities', 'केयर मार्केटप्लेस')}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#8EAA91]" />
                </Link>
                <Link
                  href="/nurse/assignments"
                  className="flex items-center justify-between rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm font-semibold text-[#29332D] hover:bg-[#F8F7F1]"
                >
                  <span className="flex items-center gap-2">
                    <Stethoscope className="h-4 w-4 text-[#214C38]" /> {tr('My Duties & Workspace', 'मेरी ड्यूटी और वर्कस्पेस')}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#8EAA91]" />
                </Link>
                {ENABLE_EXTRAS && (
                  <Link
                    href="/nurse/community"
                    className="flex items-center justify-between rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm font-semibold text-[#29332D] hover:bg-[#F8F7F1]"
                  >
                    <span className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-[#214C38]" /> {tr('Nurse Community', 'नर्स कम्युनिटी')}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#8EAA91]" />
                  </Link>
                )}
                <Link
                  href="/nurse/privacy-settings"
                  className="flex items-center justify-between rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm font-semibold text-[#29332D] hover:bg-[#F8F7F1]"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#214C38]" /> {tr('Privacy & Consents', 'गोपनीयता और सहमति')}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#8EAA91]" />
                </Link>
                <Link
                  href="/nurse/help"
                  className="flex items-center justify-between rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm font-semibold text-[#29332D] hover:bg-[#F8F7F1]"
                >
                  <span className="flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-[#214C38]" /> {tr('Help & Support', 'सहायता और हेल्पडेस्क')}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#8EAA91]" />
                </Link>
              </div>
            </SurfaceCard>

            <SurfaceCard className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#29332D]">
                  {tr('Recent Applications & Offers', 'हाल के आवेदन और ऑफर')}
                </h3>
                <Link href="/nurse/duties?tab=applications" className="text-xs font-semibold text-[#214C38] hover:underline">
                  View all
                </Link>
              </div>
              {offers.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-[#D4E2D7] p-3.5 text-center text-xs text-[#5A6C62]">
                  No applications or duty offers yet. Once your profile is Approved, browse Care Opportunities to express interest.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#EDF2EE]">
                  {offers.slice(0, 3).map((app: any) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setSelectedOffer(app)}
                      className="w-full py-2.5 text-left text-xs transition-colors hover:bg-[#F8F7F1]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#214C38]">{app.duty_code}</span>
                        <StatusBadge status={app.status} />
                      </div>
                      <p className="mt-1 font-semibold text-[#29332D]">{app.title}</p>
                      <p className="text-[11px] text-[#5A6C62]">
                        {app.locality}, {app.city} • Updated {new Date(app.updated_at).toLocaleDateString()}
                      </p>
                    </button>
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
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#4A5A52]">
                  {screening.risk_flags.map((f: string, idx: number) => (
                    <li key={idx}>• {f}</li>
                  ))}
                </ul>
              </SurfaceCard>
            )}
          </div>
        </div>
      </div>

      {/* Contextual Modal 1: 5 Independent Portal Statuses & Readiness Breakdown */}
      <ModalSheet
        open={activeModal === 'readiness'}
        onClose={() => setActiveModal(null)}
        title="Profile Readiness & 5 Independent Statuses"
        subtitle="Maruti Dreamkits separates form completeness, Admin profile approval, clinical skill verification, Verified Badge, and subscription plan."
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
            <div className="flex items-center justify-between">
              <strong className="text-[#29332D]">1. Profile Form Completion</strong>
              <span className="font-mono font-bold text-[#214C38]">{completion.percent}%</span>
            </div>
            <p className="mt-1 text-[#4A5A52]">
              Measures only whether your profile sections and required uploads are filled. Profile completion never confirms clinical competency.
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
            <div className="flex items-center justify-between">
              <strong className="text-[#29332D]">2. Profile Approval (Free)</strong>
              <StatusBadge status={status} />
            </div>
            <p className="mt-1 text-[#4A5A52]">
              Granted by Maruti Dreamkits Admin after human review of your identity, address proof, police consent, and safety check.
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
            <div className="flex items-center justify-between">
              <strong className="text-[#29332D]">3. Clinical Skill Assessment</strong>
              <span className="font-semibold text-[#214C38]">{clinicalSkillSummary}</span>
            </div>
            <p className="mt-1 text-[#4A5A52]">
              Self-declared skills require independent review by a Clinical Reviewer before higher-risk duties can be matched.
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
            <div className="flex items-center justify-between">
              <strong className="text-[#29332D]">4. Verified Badge (Optional ₹{feeAmount})</strong>
              <StatusBadge status={badge?.badge_status || 'Not Available'} />
            </div>
            <p className="mt-1 text-[#4A5A52]">
              Optional in-person original document check and practical competency demonstration. Payment never auto-grants the badge.
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
            <div className="flex items-center justify-between">
              <strong className="text-[#29332D]">5. Subscription Plan</strong>
              <span className="font-bold text-[#214C38]">{entitlement?.planName || subscriptionStatus}</span>
            </div>
            <p className="mt-1 text-[#4A5A52]">
              Controls monthly application allowance only. Subscriptions never bypass verification, police checks, or clinical eligibility.
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Link
              href="/nurse/profile"
              onClick={() => setActiveModal(null)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-semibold text-white hover:bg-[#193B2B]"
            >
              Open Profile Builder <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </ModalSheet>

      {/* Contextual Modal 2: Documents, Skills & Police Verification Summary */}
      <ModalSheet
        open={activeModal === 'verification'}
        onClose={() => setActiveModal(null)}
        title="Verification & Clinical Skill Summary"
        subtitle="Quick status check across your uploaded documents, police consent, and declared skills."
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
              <p className="text-[#5A6C62]">Mandatory Docs</p>
              <p className="mt-1 font-mono text-base font-bold text-[#214C38]">
                {completion.uploadedRequiredCount}/{completion.totalRequiredDocs}
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
              <p className="text-[#5A6C62]">Police Check</p>
              <div className="mt-1">
                <StatusBadge status={police?.status || 'Not Started'} />
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-[#DCE8DF] bg-white p-3">
            <p className="font-bold text-[#29332D]">Declared Clinical Skills ({totalSkillsCount})</p>
            {totalSkillsCount === 0 ? (
              <p className="mt-1 text-[#5A6C62]">No skills added yet. Add your clinical skills in Profile Step 3.</p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {nurseSkills.slice(0, 8).map((sk: any) => (
                  <span
                    key={sk.skill_id || sk.id}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D4E2D7] bg-[#F8F7F1] px-2 py-1 text-[11px] font-medium text-[#29332D]"
                  >
                    {sk.skill_id} • <strong className="text-[#214C38]">{sk.assessment_status || 'Self-Declared'}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Link
              href="/nurse/documents"
              onClick={() => setActiveModal(null)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#D4E2D7] bg-white px-4 text-xs font-semibold text-[#29332D]"
            >
              Documents
            </Link>
            <Link
              href="/nurse/police-verification"
              onClick={() => setActiveModal(null)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-semibold text-white"
            >
              Police Check <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </ModalSheet>

      {/* Contextual Modal 3: Subscription Entitlement Rules + GST Breakdown & Rule 46 Invoice */}
      <ModalSheet
        open={activeModal === 'plan'}
        onClose={() => {
          setActiveModal(null);
          setShowProInvoice(false);
        }}
        title="Subscription Plan & Application Allowance"
        subtitle={entitlement?.planName || subscriptionStatus}
      >
        <div className="space-y-3.5 text-xs text-[#4A5A52]">
          <div className="rounded-xl border border-[#D4E2D7] bg-[#E4F1E7]/50 p-3.5">
            <p className="font-bold text-[#214C38]">
              {entitlement
                ? entitlement.monthlyLimit < 0
                  ? `${entitlement.usedThisMonth} applications submitted this month (Unlimited)`
                  : `${entitlement.remainingThisMonth} of ${entitlement.monthlyLimit} monthly applications remaining`
                : 'Standard marketplace allowance active'}
            </p>
            {entitlement?.resetsOnLabel && (
              <p className="mt-1">Monthly counter resets automatically on {entitlement.resetsOnLabel} (IST).</p>
            )}
          </div>

          <GstPriceBreakdownStrip
            label="Nurse Pro Plan (Monthly)"
            grossAmountInr={299}
            sacCode="998314"
            placeOfSupplyState={profile?.state || 'Delhi'}
          />

          <ul className="space-y-1.5 pl-4 list-disc">
            <li>Browsing eligible masked care opportunities is always free and unlimited.</li>
            <li>Every submitted application (including withdrawn or not-selected applications) counts toward the monthly allowance.</li>
            <li>Submitting an application is an expression of interest managed by Admin and is not a confirmed job.</li>
            <li>Paid plans never bypass document verification, police checks, or clinical skill approval.</li>
          </ul>

          {showProInvoice && (
            <Rule46TaxInvoiceCard
              planTitle="Nurse Pro Plan (Monthly Subscription)"
              description="Unlimited monthly duty applications & priority care opportunity alerts"
              sacCode="998314"
              grossAmountInr={299}
              recipientName={user?.full_name || 'Registered Nurse'}
              recipientEmail={user?.email || ''}
              defaultState={profile?.state || 'Delhi'}
              paymentStatus={
                entitlement?.planCode === 'pro' ? 'Active Subscription' : 'Tax Invoice Preview (Pre-Activation)'
              }
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowProInvoice((prev) => !prev)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#C5DEC9] bg-white px-4 text-xs font-semibold text-[#214C38] hover:bg-[#E4F1E7] cursor-pointer"
            >
              {showProInvoice ? 'Hide Tax Invoice' : 'View Rule 46 Tax Invoice'}
            </button>
            <Link
              href="/nurse/duties?tab=opportunities"
              onClick={() => setActiveModal(null)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-semibold text-white"
            >
              Browse Care Opportunities <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </ModalSheet>

      {/* Contextual Modal 4: Quick Application / Offer Summary */}
      <ModalSheet
        open={Boolean(selectedOffer)}
        onClose={() => setSelectedOffer(null)}
        title={selectedOffer ? `${selectedOffer.duty_code} — ${selectedOffer.title}` : ''}
        subtitle={selectedOffer ? `${selectedOffer.locality}, ${selectedOffer.city}` : ''}
      >
        {selectedOffer && (
          <div className="space-y-3 text-xs text-[#4A5A52]">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selectedOffer.status} />
              {selectedOffer.offer_status && <StatusBadge status={selectedOffer.offer_status} />}
            </div>
            <p>
              <strong>Last Updated:</strong> {new Date(selectedOffer.updated_at).toLocaleString()}
            </p>
            {selectedOffer.admin_note && (
              <div className="rounded-xl border border-[#D4E2D7] bg-[#F8F7F1] p-3">
                <strong className="text-[#29332D]">Coordinator Note:</strong> {selectedOffer.admin_note}
              </div>
            )}
            <div className="flex justify-end pt-2">
              <Link
                href="/nurse/duties?tab=applications"
                onClick={() => setSelectedOffer(null)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-semibold text-white"
              >
                Open in My Applications <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </ModalSheet>

      {/* Contextual Modal 5: Recent Achievements (Rewards + Learning Milestones) */}
      {ENABLE_EXTRAS && (
      <ModalSheet
        open={activeModal === 'achievements'}
        onClose={() => setActiveModal(null)}
        title="Recent Achievements & Recognitions"
        subtitle="Verified DreamCare Rewards recognitions and completed Learning Centre guides."
      >
        <div className="space-y-3 text-xs">
          {!phase7?.recentAchievements || phase7.recentAchievements.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4E2D7] bg-[#F8F7F1] p-5 text-center text-[#4A5A52]">
              No achievements logged yet. Complete a short Learning Centre guide or keep your verified duties punctual to earn recognition.
            </div>
          ) : (
            <div className="space-y-2">
              {phase7.recentAchievements.map((ach: any, idx: number) => (
                <div key={idx} className="flex items-start justify-between gap-3 rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
                  <div>
                    <p className="font-bold text-[#29332D]">{ach.title}</p>
                    <p className="text-[11px] text-[#4A5A52]">
                      {ach.subtitle} • {ach.achieved_at ? new Date(ach.achieved_at).toLocaleDateString() : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {Number(ach.points || 0) > 0 && (
                      <p className="font-mono font-bold text-[#214C38]">+{ach.points} pts</p>
                    )}
                    <StatusBadge status={ach.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Link
              href="/nurse/learning"
              onClick={() => setActiveModal(null)}
              className="inline-flex h-9 items-center rounded-xl border border-[#DCE8DF] bg-white px-3.5 font-semibold text-[#214C38]"
            >
              Learning Centre
            </Link>
            <Link
              href="/nurse/rewards"
              onClick={() => setActiveModal(null)}
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#214C38] px-3.5 font-semibold text-white"
            >
              DreamCare Rewards <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </ModalSheet>
      )}
    </WorkspaceShell>
  );
}

