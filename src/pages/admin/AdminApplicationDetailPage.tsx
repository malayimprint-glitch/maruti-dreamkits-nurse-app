import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useRoute } from 'wouter';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Eye,
  History,
  Loader2,
  Mail,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import {
  ConfirmModal,
  InlineNotice,
  PrivateFilePreviewModal,
  StatusBadge,
  SurfaceCard,
} from '@/components/ui-kit';
import { OralCompetencyAdvisoryCard } from '@/components/OralCompetencyAdvisoryCard';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/auth-context';

type DetailTab = 'profile' | 'documents' | 'police' | 'ai' | 'badge' | 'duties' | 'audit' | 'messages';

const SERVICE_OPTIONS = [
  'Vital Signs Monitoring',
  'Oral Medication Support',
  'Elderly Home Care',
  'Post-Surgical Recovery',
  'Wound Dressing',
  'Mother & Newborn Care',
  'Palliative Care',
  'Catheter / Ryles Tube Care',
  'ICU / Ventilator Care',
];

export function AdminApplicationDetailPage() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';
  const [, params] = useRoute('/admin/applications/:userId');
  const userId = params?.userId || '';

  const [tab, setTab] = useState<DetailTab>('profile');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<any>(null);
  const [ocrBusyId, setOcrBusyId] = useState<string | number | null>(null);

  // Confirm modal state for profile decision or document decision
  const [modal, setModal] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    tone: 'primary' | 'danger' | 'warning' | 'success';
    onConfirm: (reason: string) => Promise<void>;
  } | null>(null);
  const [modalBusy, setModalBusy] = useState(false);

  // Police update form
  const [policeStatus, setPoliceStatus] = useState('In Progress');
  const [policeReviewerRemarks, setPoliceReviewerRemarks] = useState('');
  const [policeNotes, setPoliceNotes] = useState('');
  const [policeBusy, setPoliceBusy] = useState(false);

  // Clinical recommendation form (Clinical Reviewer & Admin)
  const [clinicalRec, setClinicalRec] = useState('Recommend Approval');
  const [clinicalRecNotes, setClinicalRecNotes] = useState('');
  const [clinicalRecBusy, setClinicalRecBusy] = useState(false);

  // Per-skill competency assessment drafts
  const [skillDrafts, setSkillDrafts] = useState<Record<string, { assessment_status: string; reviewer_remarks: string }>>({});
  const [skillSavingId, setSkillSavingId] = useState<string | null>(null);

  // Safety screening human review form
  const [screeningReview, setScreeningReview] = useState({
    reviewer_status: 'Reviewed - Cleared',
    reviewer_remarks: '',
    further_action_required: '',
  });
  const [screeningReviewBusy, setScreeningReviewBusy] = useState(false);

  // Badge payment verification (Admin-only)
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentBusy, setPaymentBusy] = useState(false);

  // Badge assessment rubric form
  const [assessForm, setAssessForm] = useState({
    assessment_status: 'Completed - Passed',
    badge_status: 'Verified',
    score_knowledge: 90,
    score_practical: 90,
    score_communication: 90,
    score_safety: 92,
    assessor_name: '',
    assessor_notes: '',
    verification_level: 'Standard Home Care',
    approved_services: ['Vital Signs Monitoring', 'Elderly Home Care'] as string[],
  });
  const [assessBusy, setAssessBusy] = useState(false);

  // Admin-only nurse subscription management
  const [subForm, setSubForm] = useState({
    plan_code: 'free' as 'free' | 'pro',
    status: 'Active' as 'Active' | 'Expired' | 'Paused',
    expires_at: '',
    notes: '',
  });
  const [subBusy, setSubBusy] = useState(false);

  // Admin verification status override
  const [verifStatusDraft, setVerifStatusDraft] = useState('Pending');
  const [verifReasonDraft, setVerifReasonDraft] = useState('');
  const [verifBusy, setVerifBusy] = useState(false);

  // Admin schedule practical assessment
  const [scheduleForm, setScheduleForm] = useState({
    slot_date: '',
    slot_time: '10:00 AM – 11:30 AM',
    assessment_centre: 'Maruti Dreamkits Clinical Hub — Pune (Kothrud)',
    assessment_mode: 'In-Person Centre Visit',
    reason: '',
  });
  const [scheduleBusy, setScheduleBusy] = useState(false);

  // Structured Admin-to-Nurse messaging
  const [msgForm, setMsgForm] = useState({
    category: 'Verification',
    subject: '',
    body: '',
    related_duty_id: '',
  });
  const [msgBusy, setMsgBusy] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await apiRequest(`/api/admin/applications/${userId}`);
      setData(res);
      if (res.profile) {
        setClinicalRec(
          res.profile.clinical_recommendation && res.profile.clinical_recommendation !== 'Pending Clinical Review'
            ? res.profile.clinical_recommendation
            : 'Recommend Approval'
        );
        setClinicalRecNotes(res.profile.clinical_recommendation_notes || '');
        setVerifStatusDraft(res.profile.verification_status || 'Pending');
      }
      if (res.nurseSkills) {
        const nextDrafts: Record<string, { assessment_status: string; reviewer_remarks: string }> = {};
        for (const sk of res.nurseSkills) {
          nextDrafts[sk.skill_id] = {
            assessment_status: sk.assessment_status || 'Self-Declared',
            reviewer_remarks: sk.reviewer_remarks || '',
          };
        }
        setSkillDrafts(nextDrafts);
      }
      if (res.police) {
        setPoliceStatus(res.police.status || 'Consent Submitted');
        setPoliceReviewerRemarks(res.police.reviewer_remarks || '');
        setPoliceNotes(res.police.admin_internal_notes || '');
      }
      if (res.screening) {
        setScreeningReview({
          reviewer_status:
            res.screening.reviewer_status && res.screening.reviewer_status !== 'Pending Human Review'
              ? res.screening.reviewer_status
              : 'Reviewed - Cleared',
          reviewer_remarks: res.screening.reviewer_remarks || '',
          further_action_required: res.screening.further_action_required || '',
        });
      }
      if (res.badge) {
        setScheduleForm((prev) => ({
          ...prev,
          slot_date: res.badge.slot_date || prev.slot_date || new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
          slot_time: res.badge.slot_time || prev.slot_time,
          assessment_centre: res.badge.assessment_centre || prev.assessment_centre,
          assessment_mode: res.badge.assessment_mode || prev.assessment_mode,
        }));
        setAssessForm({
          assessment_status:
            res.badge.assessment_status === 'Slot Booked'
              ? 'Completed - Passed'
              : res.badge.assessment_status || 'Completed - Passed',
          badge_status: ['Verified', 'Under Assessment', 'Not Approved', 'Expired', 'Suspended'].includes(
            res.badge.badge_status
          )
            ? res.badge.badge_status
            : 'Verified',
          score_knowledge: res.badge.score_knowledge ?? 90,
          score_practical: res.badge.score_practical ?? 90,
          score_communication: res.badge.score_communication ?? 90,
          score_safety: res.badge.score_safety ?? 92,
          assessor_name: res.badge.assessor_name || currentUser?.full_name || 'Senior RN Assessor',
          assessor_notes: res.badge.assessor_notes || '',
          verification_level: res.badge.verification_level || 'Standard Home Care',
          approved_services:
            res.badge.approved_services?.length > 0
              ? res.badge.approved_services
              : ['Vital Signs Monitoring', 'Elderly Home Care'],
        });
      }
      if (res.subscription) {
        setSubForm({
          plan_code: res.subscription.assignedPlanCode === 'pro' ? 'pro' : 'free',
          status: res.subscription.subscriptionStatus || 'Active',
          expires_at: res.subscription.expiresAt ? String(res.subscription.expiresAt).slice(0, 10) : '',
          notes: res.subscriptionRecord?.notes || '',
        });
      }
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load nurse dossier.' });
    } finally {
      setLoading(false);
    }
  }, [userId, currentUser?.full_name]);

  useEffect(() => {
    void load();
  }, [load]);

  const openProfileDecision = (
    nextStatus: 'Under Review' | 'Approved' | 'Correction Required' | 'Rejected' | 'Suspended',
    tone: 'primary' | 'success' | 'warning' | 'danger',
    isReinstate = false
  ) => {
    setModal({
      open: true,
      title: isReinstate ? `Reinstate Nurse Profile (${nextStatus})` : `Mark Application "${nextStatus}"`,
      description: `This updates ${data.user.full_name}'s status to ${nextStatus}, notifies the nurse immediately, and records your written reason in the immutable audit log.`,
      confirmLabel: isReinstate ? 'Confirm Reinstate' : `Confirm ${nextStatus}`,
      tone,
      onConfirm: async (reason) => {
        setModalBusy(true);
        try {
          await apiRequest(`/api/admin/applications/${userId}/decision`, {
            method: 'POST',
            body: { status: nextStatus, reason, isReinstate },
          });
          setNotice({ tone: 'success', text: isReinstate ? `Profile reinstated as ${nextStatus}.` : `Application marked ${nextStatus}.` });
          setModal(null);
          await load();
        } catch (err: any) {
          setNotice({ tone: 'error', text: err?.message || 'Decision failed.' });
        } finally {
          setModalBusy(false);
        }
      },
    });
  };

  const handleClinicalRecommendation = async (e: FormEvent) => {
    e.preventDefault();
    if (clinicalRecNotes.trim().length < 4) {
      setNotice({ tone: 'error', text: 'Enter clinical justification notes (at least 4 characters).' });
      return;
    }
    setClinicalRecBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/applications/${userId}/clinical-recommendation`, {
        method: 'POST',
        body: { recommendation: clinicalRec, notes: clinicalRecNotes.trim() },
      });
      setNotice({ tone: 'success', text: `Clinical recommendation recorded: ${clinicalRec}.` });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Failed to save clinical recommendation.' });
    } finally {
      setClinicalRecBusy(false);
    }
  };

  const handleAssessSkill = async (skillId: string) => {
    const draft = skillDrafts[skillId];
    if (!draft) return;
    setSkillSavingId(skillId);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/applications/${userId}/skills/${encodeURIComponent(skillId)}/assess`, {
        method: 'PATCH',
        body: draft,
      });
      setNotice({ tone: 'success', text: `Skill competency updated to "${draft.assessment_status}".` });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to update skill competency.' });
    } finally {
      setSkillSavingId(null);
    }
  };

  const handleSaveSubscription = async (e: FormEvent) => {
    e.preventDefault();
    setSubBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/applications/${userId}/subscription`, {
        method: 'PUT',
        body: {
          plan_code: subForm.plan_code,
          status: subForm.status,
          expires_at: subForm.expires_at || null,
          notes: subForm.notes.trim(),
        },
      });
      setNotice({ tone: 'success', text: 'Nurse marketplace subscription entitlement updated.' });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to update subscription.' });
    } finally {
      setSubBusy(false);
    }
  };

  const handleScreeningReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setScreeningReviewBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/applications/${userId}/screening/review`, {
        method: 'POST',
        body: screeningReview,
      });
      setNotice({ tone: 'success', text: `Safety screening marked "${screeningReview.reviewer_status}".` });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not save screening review.' });
    } finally {
      setScreeningReviewBusy(false);
    }
  };

  const openDocDecision = (doc: any, nextStatus: 'Verified' | 'Issue Found' | 'Rejected' | 'Expired') => {
    setModal({
      open: true,
      title: `${nextStatus} Document: ${doc.original_name}`,
      description:
        nextStatus === 'Verified'
          ? 'Confirm that you inspected this private document and it matches the applicant’s profile.'
          : 'Rejecting or marking a document Expired automatically unlocks the nurse’s application under "Correction Required" with your explanation.',
      confirmLabel: `Mark ${nextStatus}`,
      tone: nextStatus === 'Verified' ? 'success' : 'warning',
      onConfirm: async (reason) => {
        setModalBusy(true);
        try {
          await apiRequest(`/api/admin/documents/${doc.id}/review`, {
            method: 'POST',
            body: { status: nextStatus, comment: reason },
          });
          setNotice({ tone: 'success', text: `Document marked ${nextStatus}.` });
          setModal(null);
          await load();
        } catch (err: any) {
          setNotice({ tone: 'error', text: err?.message || 'Document update failed.' });
        } finally {
          setModalBusy(false);
        }
      },
    });
  };

  const handleRunOcr = async (docId: string | number) => {
    setOcrBusyId(docId);
    setNotice(null);
    try {
      await apiRequest(`/api/documents/${docId}/ocr`, { method: 'POST' });
      setNotice({ tone: 'success', text: 'Gemini AI OCR extraction refreshed.' });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'OCR failed.' });
    } finally {
      setOcrBusyId(null);
    }
  };

  const handlePoliceUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setPoliceBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/police/${userId}`, {
        method: 'POST',
        body: {
          status: policeStatus,
          reviewer_remarks: policeReviewerRemarks,
          admin_internal_notes: policeNotes,
          reason: policeReviewerRemarks || policeNotes,
        },
      });
      setNotice({ tone: 'success', text: `Police verification updated to ${policeStatus}.` });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not update police verification.' });
    } finally {
      setPoliceBusy(false);
    }
  };

  const handleVerifyBadgePayment = async (approved: boolean) => {
    if (paymentNote.trim().length < 4) {
      setNotice({ tone: 'error', text: 'Enter a payment verification note (at least 4 characters).' });
      return;
    }
    setPaymentBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/badge/${userId}/verify-payment`, {
        method: 'POST',
        body: { approved, note: paymentNote.trim() },
      });
      setPaymentNote('');
      setNotice({
        tone: 'success',
        text: approved
          ? 'Payment verified — Assessment Slot Booking is now unlocked for this nurse.'
          : 'Payment evidence rejected and nurse notified to resubmit.',
      });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not update payment verification.' });
    } finally {
      setPaymentBusy(false);
    }
  };

  const handleBadgeAssessment = async (e: FormEvent) => {
    e.preventDefault();
    setAssessBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/badge/${userId}/assess`, {
        method: 'POST',
        body: assessForm,
      });
      setNotice({ tone: 'success', text: 'Staff clinical assessment & Verified Badge decision saved.' });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not save assessment decision.' });
    } finally {
      setAssessBusy(false);
    }
  };

  const toggleApprovedService = (svc: string) => {
    setAssessForm((prev) => ({
      ...prev,
      approved_services: prev.approved_services.includes(svc)
        ? prev.approved_services.filter((s) => s !== svc)
        : [...prev.approved_services, svc],
    }));
  };

  const handleUpdateVerificationStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (verifReasonDraft.trim().length < 4) {
      setNotice({ tone: 'error', text: 'Please enter a reason (4+ characters) for updating verification status.' });
      return;
    }
    setVerifBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/applications/${userId}/verification-status`, {
        method: 'POST',
        body: { verification_status: verifStatusDraft, reason: verifReasonDraft.trim() },
      });
      setVerifReasonDraft('');
      setNotice({ tone: 'success', text: `Verification status updated to "${verifStatusDraft}".` });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to update verification status.' });
    } finally {
      setVerifBusy(false);
    }
  };

  const handleScheduleAssessmentByAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setScheduleBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/badge/${userId}/schedule`, {
        method: 'POST',
        body: scheduleForm,
      });
      setScheduleForm((prev) => ({ ...prev, reason: '' }));
      setNotice({ tone: 'success', text: 'Clinical assessment scheduled and nurse notified.' });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to schedule assessment.' });
    } finally {
      setScheduleBusy(false);
    }
  };

  const handleSendStructuredMessage = async (e: FormEvent) => {
    e.preventDefault();
    setMsgBusy(true);
    setNotice(null);
    try {
      await apiRequest('/api/admin/messages', {
        method: 'POST',
        body: {
          nurse_id: userId,
          category: msgForm.category,
          subject: msgForm.subject.trim(),
          body: msgForm.body.trim(),
          related_duty_id: msgForm.related_duty_id ? Number(msgForm.related_duty_id) : null,
        },
      });
      setMsgForm({ category: msgForm.category, subject: '', body: '', related_duty_id: '' });
      setNotice({ tone: 'success', text: 'Structured message sent to nurse and recorded in audit trail.' });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Failed to send message.' });
    } finally {
      setMsgBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <WorkspaceShell>
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading nurse dossier...
        </div>
      </WorkspaceShell>
    );
  }

  const {
    user,
    profile,
    nurseSkills = [],
    references,
    documents,
    police,
    screening,
    badge,
    duties,
    auditLogs,
    assessmentHistory = [],
    messages = [],
  } = data;
  const feeAmount = badge?.fee_amount ?? data.platformSettings?.verified_badge_fee_inr ?? 500;
  const validityDays = badge?.validity_days ?? data.platformSettings?.verified_badge_validity_days ?? 365;

  const tabs: { id: DetailTab; label: string }[] = [
    { id: 'profile', label: `1. Profile & Skills (${nurseSkills.length})` },
    { id: 'documents', label: `2. Documents (${documents.length})` },
    { id: 'police', label: '3. Police Check' },
    { id: 'ai', label: '4. Safety Screening' },
    { id: 'badge', label: `5. ₹${feeAmount} Badge & Assessment` },
    { id: 'duties', label: `6. Duties (${duties.length})` },
    { id: 'audit', label: `7. Audit (${auditLogs.length})` },
    { id: 'messages', label: `8. Messages (${messages.length})` },
  ];

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <Link
              href="/admin/applications"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#145DA0] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Applications
            </Link>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-[#172B4D]">{user.full_name}</h1>
              <span className="font-mono text-xs font-bold text-slate-500">{profile.application_id}</span>
              <StatusBadge status={profile.application_status} />
              {profile.verification_status && <StatusBadge status={profile.verification_status} />}
              {badge?.badge_status && badge.badge_status !== 'Not Available' && <StatusBadge status={badge.badge_status} />}
            </div>
            <p className="mt-1 text-xs text-[#4A5D75]">
              {profile.qualification || 'Qualification pending'} • {profile.city || 'No city'}, {profile.state} •{' '}
              <span className="font-mono">{user.mobile}</span> • {user.email}
            </p>
          </div>

          {isAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              {profile.application_status === 'Submitted' && (
                <button
                  type="button"
                  onClick={() => openProfileDecision('Under Review', 'primary')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-3.5 text-xs font-semibold text-white hover:bg-[#0F487D]"
                >
                  Start Review
                </button>
              )}
              {['Suspended', 'Rejected'].includes(profile.application_status) && (
                <button
                  type="button"
                  onClick={() => openProfileDecision('Approved', 'success', true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reinstate Profile
                </button>
              )}
              <button
                type="button"
                onClick={() => openProfileDecision('Approved', 'success')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve Profile
              </button>
              <button
                type="button"
                onClick={() => openProfileDecision('Correction Required', 'warning')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <AlertTriangle className="h-3.5 w-3.5" /> Request Correction
              </button>
              <button
                type="button"
                onClick={() => openProfileDecision('Rejected', 'danger')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <XCircle className="h-3.5 w-3.5" /> Reject
              </button>
              <button
                type="button"
                onClick={() => openProfileDecision('Suspended', 'danger')}
                className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Suspend
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs text-[#145DA0]">
              <strong>Clinical Reviewer View:</strong> Assess clinical skills, review AI screening, record practical assessments, and submit a formal clinical recommendation below.
            </div>
          )}
        </div>

        {/* Re-review Alert & Clinical Reviewer Recommendation Box */}
        {Boolean(profile.re_review_required) && profile.re_review_reason && (
          <InlineNotice tone="warning" title="Re-Review Required (Credential / Skill Change)">
            {profile.re_review_reason}
          </InlineNotice>
        )}

        <SurfaceCard className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-[#145DA0]" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Clinical Reviewer Recommendation
                </span>
                <StatusBadge status={profile.clinical_recommendation || 'Pending Clinical Review'} />
              </div>
              {profile.clinical_recommendation_notes && (
                <p className="mt-1 text-xs text-[#4A5D75]">
                  {profile.clinical_recommendation_notes}
                  {profile.clinical_reviewer_name ? ` — ${profile.clinical_reviewer_name}` : ''}
                </p>
              )}
            </div>

            <form onSubmit={(e) => void handleClinicalRecommendation(e)} className="flex flex-wrap items-center gap-2">
              <select
                value={clinicalRec}
                onChange={(e) => setClinicalRec(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold"
              >
                <option value="Recommend Approval">Recommend Approval</option>
                <option value="Recommend Rejection">Recommend Rejection</option>
                <option value="Recommend Further Training">Recommend Further Training</option>
                <option value="Recommend Practical Assessment">Recommend Practical Assessment</option>
              </select>
              <input
                type="text"
                value={clinicalRecNotes}
                onChange={(e) => setClinicalRecNotes(e.target.value)}
                placeholder="Clinical recommendation justification..."
                className="h-9 w-60 rounded-lg border border-slate-300 px-2.5 text-xs"
              />
              <button
                type="submit"
                disabled={clinicalRecBusy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-3 text-xs font-semibold text-white hover:bg-[#0F487D] disabled:opacity-60"
              >
                {clinicalRecBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save Recommendation
              </button>
            </form>
          </div>
        </SurfaceCard>

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {/* 7 Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-[#145DA0] text-white'
                  : 'bg-white text-[#4A5D75] border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: PROFILE & STRUCTURED CLINICAL SKILLS */}
        {tab === 'profile' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <SurfaceCard className="p-5 space-y-3 text-sm">
                <h2 className="text-base font-bold text-[#172B4D]">Personal & Work Preferences</h2>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div><span className="text-slate-500">DOB:</span> <strong className="block text-[#172B4D]">{profile.dob || '—'}</strong></div>
                  <div><span className="text-slate-500">Gender / Preferred Lang:</span> <strong className="block text-[#172B4D]">{profile.gender || '—'} • {profile.preferred_language || 'English'}</strong></div>
                  <div className="col-span-2"><span className="text-slate-500">Current Address:</span> <strong className="block text-[#172B4D]">{profile.current_address || '—'}</strong></div>
                  <div className="col-span-2"><span className="text-slate-500">Permanent Address:</span> <strong className="block text-[#172B4D]">{profile.permanent_address || '—'}</strong></div>
                  <div><span className="text-slate-500">Locality / City:</span> <strong className="block text-[#172B4D]">{profile.locality}, {profile.city} ({profile.pincode})</strong></div>
                  <div><span className="text-slate-500">Travel Radius:</span> <strong className="block font-mono text-[#172B4D]">{profile.travel_radius_km} km</strong></div>
                  <div><span className="text-slate-500">Care Mode / Type:</span> <strong className="block text-[#172B4D]">{profile.care_engagement_mode || 'Both'} • {profile.availability_type || '—'}</strong></div>
                  <div><span className="text-slate-500">Duration / Available From:</span> <strong className="block text-[#172B4D]">{profile.duty_duration_preference || 'Both'} • {profile.available_from || 'Immediate'}</strong></div>
                  <div className="col-span-2"><span className="text-slate-500">Working Days:</span> <strong className="block text-[#172B4D]">{(profile.preferred_working_days || []).join(', ') || '—'}</strong></div>
                  <div className="col-span-2"><span className="text-slate-500">Preferred Shifts:</span> <strong className="block text-[#172B4D]">{(profile.shift_preferences || []).join(', ') || '—'}</strong></div>
                  <div><span className="text-slate-500">Expected Compensation:</span> <strong className="block font-mono text-[#172B4D]">{profile.expected_compensation_daily ? `₹${profile.expected_compensation_daily}/day` : '—'}{profile.expected_compensation_monthly ? ` • ₹${profile.expected_compensation_monthly}/mo` : ''}</strong></div>
                  <div><span className="text-slate-500">Spoken Languages:</span> <strong className="block text-[#172B4D]">{(profile.languages || []).join(', ') || '—'}</strong></div>
                </div>
              </SurfaceCard>

              <SurfaceCard className="p-5 space-y-3 text-sm">
                <h2 className="text-base font-bold text-[#172B4D]">Nursing Credentials & References</h2>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div><span className="text-slate-500">Qualification:</span> <strong className="block text-[#172B4D]">{profile.qualification || '—'} ({profile.graduation_year || '—'})</strong></div>
                  <div><span className="text-slate-500">Experience:</span> <strong className="block font-mono text-[#172B4D]">{profile.experience_years} yrs</strong></div>
                  <div><span className="text-slate-500">Issuing Authority / Council:</span> <strong className="block text-[#172B4D]">{profile.council_name || '—'}</strong></div>
                  <div><span className="text-slate-500">Registration No:</span> <strong className="block font-mono text-[#172B4D]">{profile.registration_number || '—'}</strong></div>
                  <div><span className="text-slate-500">Valid Until:</span> <strong className="block font-mono text-[#172B4D]">{profile.registration_expiry || '—'}</strong></div>
                  <div><span className="text-slate-500">Last Employer:</span> <strong className="block text-[#172B4D]">{profile.current_employer || '—'}</strong></div>
                  <div className="col-span-2"><span className="text-slate-500">Previous Employment:</span> <strong className="block text-[#172B4D]">{profile.previous_employment || '—'}</strong></div>
                </div>
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-slate-500">Professional References ({references.length}):</p>
                  <div className="mt-1.5 space-y-1.5 text-xs">
                    {references.map((r: any) => (
                      <p key={r.id} className="text-[#172B4D]">
                        <strong>{r.ref_name}</strong> ({r.designation}, {r.organization}) — <span className="font-mono">{r.phone}</span>
                      </p>
                    ))}
                  </div>
                </div>
              </SurfaceCard>
            </div>

            {isAdmin && (
              <SurfaceCard className="p-4">
                <form
                  onSubmit={(e) => void handleUpdateVerificationStatus(e)}
                  className="flex flex-col gap-3 sm:flex-row sm:items-end"
                >
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                      Verification Status Override (Admin)
                    </label>
                    <select
                      value={verifStatusDraft}
                      onChange={(e) => setVerifStatusDraft(e.target.value)}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold"
                    >
                      <option value="Not Started">Not Started</option>
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Verified">Verified</option>
                      <option value="Issue Found">Issue Found</option>
                      <option value="Expired">Expired</option>
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Audit Reason *</label>
                    <input
                      type="text"
                      value={verifReasonDraft}
                      onChange={(e) => setVerifReasonDraft(e.target.value)}
                      placeholder="Explain why verification status is being updated..."
                      className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={verifBusy}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-3.5 text-xs font-semibold text-white hover:bg-[#0F487D]"
                  >
                    {verifBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    Update Verification Status
                  </button>
                </form>
              </SurfaceCard>
            )}

            {/* Structured Per-Skill Clinical Competency Review */}
            <SurfaceCard className="p-5 space-y-3">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">Structured Clinical Skills & Competency Assessment</h2>
                <p className="text-xs text-[#4A5D75]">
                  Self-declared skills do not automatically imply competency. Assess each declared skill below with clinical remarks.
                </p>
              </div>
              {nurseSkills.length === 0 ? (
                <p className="text-sm text-slate-500">No skills declared yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {nurseSkills.map((sk: any) => {
                    const draft = skillDrafts[sk.skill_id] || {
                      assessment_status: sk.assessment_status || 'Self-Declared',
                      reviewer_remarks: sk.reviewer_remarks || '',
                    };
                    return (
                      <div key={sk.skill_id} className="p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#172B4D]">{sk.label || sk.skill_id.replace(/_/g, ' ')}</span>
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              Self-Declared: {sk.self_declared_level || sk.level}
                            </span>
                            {sk.highRisk && (
                              <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                High-Risk Procedure
                              </span>
                            )}
                            <StatusBadge status={sk.assessment_status || 'Self-Declared'} />
                          </div>
                          {sk.reviewer_name && (
                            <span className="text-[11px] text-slate-400">Assessed by {sk.reviewer_name}</span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2 text-xs text-[#4A5D75] sm:grid-cols-3">
                          <span><strong>Duration:</strong> {sk.experience_duration || '—'}</span>
                          <span><strong>Cases Handled:</strong> {sk.cases_handled || '—'}</span>
                          <span><strong>Evidence:</strong> {sk.supporting_evidence || '—'}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <select
                            value={draft.assessment_status}
                            onChange={(e) =>
                              setSkillDrafts((prev) => ({
                                ...prev,
                                [sk.skill_id]: { ...draft, assessment_status: e.target.value },
                              }))
                            }
                            className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold"
                          >
                            <option value="Self-Declared">Self-Declared</option>
                            <option value="Under Clinical Review">Under Clinical Review</option>
                            <option value="Competent">Competent</option>
                            <option value="Training Recommended">Training Recommended</option>
                            <option value="Not Competent">Not Competent</option>
                          </select>
                          <input
                            type="text"
                            value={draft.reviewer_remarks}
                            onChange={(e) =>
                              setSkillDrafts((prev) => ({
                                ...prev,
                                [sk.skill_id]: { ...draft, reviewer_remarks: e.target.value },
                              }))
                            }
                            placeholder="Clinical reviewer competency remarks..."
                            className="h-8 flex-1 min-w-[200px] rounded-lg border border-slate-300 px-2.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={skillSavingId === sk.skill_id}
                            onClick={() => void handleAssessSkill(sk.skill_id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#145DA0] px-3 text-xs font-semibold text-white hover:bg-[#0F487D] disabled:opacity-60"
                          >
                            {skillSavingId === sk.skill_id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfaceCard>
          </div>
        )}

        {/* TAB 2: DOCUMENTS */}
        {tab === 'documents' && (
          <div className="space-y-4">
            {!isAdmin && (
              <InlineNotice tone="info">
                Clinical Reviewers can inspect private files and run advisory Gemini AI OCR. Final document approval / rejection is strictly an Admin responsibility.
              </InlineNotice>
            )}
            {documents.length === 0 ? (
              <SurfaceCard className="p-8 text-center text-sm text-slate-500">
                No documents uploaded by this nurse yet.
              </SurfaceCard>
            ) : (
              documents.map((doc: any) => (
                <SurfaceCard key={doc.id} className="p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#172B4D]">{doc.doc_type.replace(/_/g, ' ').toUpperCase()}</span>
                        <StatusBadge status={doc.status} />
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        Ref: {doc.file_reference || `DOC-${doc.id}`} • {doc.original_name} • {(doc.file_size / 1024).toFixed(0)} KB
                        {doc.uploaded_at ? ` • Uploaded ${String(doc.uploaded_at).slice(0, 10)}` : ''}
                        {doc.expiry_date ? ` • Valid until ${doc.expiry_date}` : ''}
                      </p>
                      {doc.admin_comment && (
                        <p className="mt-1.5 text-xs text-amber-800">
                          <strong>Admin Remarks:</strong> {doc.admin_comment}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> Inspect File
                      </button>
                      <button
                        type="button"
                        disabled={ocrBusyId === doc.id}
                        onClick={() => void handleRunOcr(doc.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#1BA39C] bg-[#E8F7F6] px-3 text-xs font-semibold text-[#116E69]"
                      >
                        {ocrBusyId === doc.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                        Run AI OCR
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => openDocDecision(doc, 'Verified')}
                            className="h-8 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => openDocDecision(doc, 'Issue Found')}
                            className="h-8 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
                          >
                            Issue Found
                          </button>
                          <button
                            type="button"
                            onClick={() => openDocDecision(doc, 'Expired')}
                            className="h-8 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            Mark Expired
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {doc.ai_ocr && (
                    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                      <p className="font-bold text-[#172B4D]">Gemini AI OCR Comparison (Advisory)</p>
                      <p className="mt-1 text-[#4A5D75]">{doc.ai_ocr.summary}</p>
                      <div className="mt-1.5 grid grid-cols-2 gap-2 font-mono text-[11px] text-slate-600 sm:grid-cols-4">
                        <span>Extracted Name: {doc.ai_ocr.extractedName || '—'}</span>
                        <span>DOB: {doc.ai_ocr.extractedDob || '—'}</span>
                        <span>Reg No: {doc.ai_ocr.extractedRegNo || '—'}</span>
                        <span>Expiry: {doc.ai_ocr.extractedExpiry || '—'}</span>
                      </div>
                      {doc.ai_ocr.missingFields?.length > 0 && (
                        <p className="mt-1.5 text-amber-800">
                          <strong>Missing Fields:</strong> {doc.ai_ocr.missingFields.join(', ')}
                        </p>
                      )}
                      {doc.ai_ocr.expiryIssues?.length > 0 && (
                        <p className="mt-1 font-semibold text-red-700">
                          Expiry Issues: {doc.ai_ocr.expiryIssues.join(' • ')}
                        </p>
                      )}
                      {doc.ai_ocr.mismatches?.length > 0 && (
                        <p className="mt-1 font-semibold text-amber-800">
                          Mismatches: {doc.ai_ocr.mismatches.join(' • ')}
                        </p>
                      )}
                    </div>
                  )}

                  {doc.reupload_history?.length > 0 && (
                    <details className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                      <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-[#172B4D]">
                        <History className="h-3.5 w-3.5 text-[#145DA0]" />
                        Re-upload History ({doc.reupload_history.length} prior version{doc.reupload_history.length > 1 ? 's' : ''})
                      </summary>
                      <div className="mt-2 divide-y divide-slate-100">
                        {doc.reupload_history.map((v: any) => (
                          <div key={v.id} className="py-1.5 text-[11px] text-slate-600">
                            <span className="font-mono font-semibold text-[#172B4D]">
                              {v.file_reference || `VER-${v.id}`} • {v.original_name}
                            </span>{' '}
                            — Prior Status: <strong>{v.previous_status}</strong> • Replaced: {String(v.replaced_at || '').slice(0, 10)}
                            {v.previous_admin_comment ? ` • Note: ${v.previous_admin_comment}` : ''}
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </SurfaceCard>
              ))
            )}
          </div>
        )}

        {/* TAB 3: POLICE CHECK */}
        {tab === 'police' && (
          <SurfaceCard className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#145DA0]" />
                <h2 className="text-base font-bold text-[#172B4D]">Police Verification & Compliance Notes</h2>
              </div>
              <div className="flex items-center gap-2">
                {police?.reference_id && <span className="font-mono text-xs font-bold">{police.reference_id}</span>}
                <StatusBadge status={police?.status || 'Not Started'} />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div><span className="text-slate-500">Consent Date:</span> <strong className="block font-mono text-[#172B4D]">{police?.consent_date ? String(police.consent_date).slice(0, 10) : '—'}</strong></div>
              <div><span className="text-slate-500">Supporting Evidence / PCC Ref:</span> <strong className="block text-[#172B4D]">{police?.supporting_evidence || '—'}</strong></div>
              <div><span className="text-slate-500">Current Address:</span> <strong className="block text-[#172B4D]">{police?.current_address || '—'}</strong></div>
              <div><span className="text-slate-500">Permanent Address:</span> <strong className="block text-[#172B4D]">{police?.permanent_address || '—'}</strong></div>
              <div><span className="text-slate-500">Previous Address:</span> <strong className="block text-[#172B4D]">{police?.previous_address || '—'}</strong></div>
              <div><span className="text-slate-500">Police Station / Duration:</span> <strong className="block text-[#172B4D]">{police?.police_station || '—'} ({police?.residence_duration || '—'})</strong></div>
            </div>

            {isAdmin ? (
              <form onSubmit={(e) => void handlePoliceUpdate(e)} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Update Verification Status</label>
                  <select
                    value={policeStatus}
                    onChange={(e) => setPoliceStatus(e.target.value)}
                    className="h-10 w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="Not Started">Not Started</option>
                    <option value="Consent Submitted">Consent Submitted</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Verified">Verified</option>
                    <option value="Issue Found">Issue Found</option>
                    <option value="Additional Information Required">Additional Information Required</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                    Reviewer Remarks (Visible to Nurse)
                  </label>
                  <input
                    type="text"
                    value={policeReviewerRemarks}
                    onChange={(e) => setPoliceReviewerRemarks(e.target.value)}
                    placeholder="e.g., Additional address proof needed for 2022–2023 residence..."
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                    Admin Internal Compliance Notes (Strictly Hidden from Nurse) *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={policeNotes}
                    onChange={(e) => setPoliceNotes(e.target.value)}
                    placeholder="Record PCC portal reference number, verification officer contact, or discrepancy notes..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={policeBusy}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D]"
                >
                  {policeBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Police Stage & Audit Log
                </button>
              </form>
            ) : (
              <div className="mt-4">
                <InlineNotice tone="info">
                  Police clearance status updates and internal compliance notes are restricted to Admin operators.
                </InlineNotice>
              </div>
            )}
          </SurfaceCard>
        )}

        {/* TAB 4: AI ADVISORY & HUMAN SAFETY SCREENING REVIEW */}
        {tab === 'ai' && (
          <SurfaceCard className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">Safety Screening & Human Clinical Sign-Off</h2>
                <p className="text-xs text-[#4A5D75]">
                  Gemini AI provides advisory extraction and risk flags only — human Clinical Reviewer / Admin sign-off is required.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {screening?.reviewer_status && <StatusBadge status={screening.reviewer_status} />}
                {screening?.risk_level && <StatusBadge status={screening.risk_level} />}
              </div>
            </div>

            {!screening ? (
              <p className="text-sm text-slate-500">
                This nurse has not completed the Oral Clinical Competency or 10-question clinical safety screening yet.
              </p>
            ) : (
              <>
                {screening.completed_at ? (
                  <>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Combined Score</p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#172B4D]">{screening.knowledge_score}%</p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Objective MCQ</p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#172B4D]">
                          {screening.mcq_score ?? screening.knowledge_score}%
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Safety Awareness</p>
                        <p className="mt-1 text-sm font-bold text-[#172B4D]">{screening.safety_rating}</p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Communication</p>
                        <p className="mt-1 text-sm font-bold text-[#172B4D]">{screening.communication_rating}</p>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-[#172B4D]">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">AI Advisory Summary</p>
                      <p className="mt-1.5 leading-relaxed">{screening.admin_brief}</p>
                    </div>

                    {screening.risk_flags?.length > 0 && (
                      <InlineNotice tone="warning" title="Detected Safety Flags">
                        <ul className="space-y-1">
                          {screening.risk_flags.map((f: string, idx: number) => (
                            <li key={idx}>• {f}</li>
                          ))}
                        </ul>
                      </InlineNotice>
                    )}

                    {screening.knowledge_gaps?.length > 0 && (
                      <InlineNotice tone="info" title="Detected Knowledge Gaps">
                        <ul className="space-y-1">
                          {screening.knowledge_gaps.map((g: string, idx: number) => (
                            <li key={idx}>• {g}</li>
                          ))}
                        </ul>
                      </InlineNotice>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[#5A6C62]">
                    The 10-question written safety screening is not yet submitted, while oral competency records are shown below.
                  </p>
                )}

                {/* Oral Clinical Competency Breakdown (Suctioning, Catheter, Ryles/NG Tube) */}
                {screening.oral_competency && (
                  <OralCompetencyAdvisoryCard oral={screening.oral_competency} showTranscripts />
                )}

                <form onSubmit={(e) => void handleScreeningReviewSubmit(e)} className="space-y-3 border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-bold text-[#29332D]">Human Reviewer Sign-Off</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#29332D]">Reviewer Status</label>
                      <select
                        value={screeningReview.reviewer_status}
                        onChange={(e) => setScreeningReview({ ...screeningReview, reviewer_status: e.target.value })}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                      >
                        <option value="Pending Human Review">Pending Human Review</option>
                        <option value="Reviewed - Cleared">Reviewed - Cleared</option>
                        <option value="Reviewed - Follow-up Needed">Reviewed - Follow-up Needed</option>
                        <option value="Training Recommended">Training Recommended</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#29332D]">Further Action Required (Optional)</label>
                      <input
                        type="text"
                        value={screeningReview.further_action_required}
                        onChange={(e) => setScreeningReview({ ...screeningReview, further_action_required: e.target.value })}
                        placeholder="e.g., Complete infection-control refresher before ICU duties"
                        className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-[#29332D]">Reviewer Remarks *</label>
                      <textarea
                        rows={2}
                        required
                        value={screeningReview.reviewer_remarks}
                        onChange={(e) => setScreeningReview({ ...screeningReview, reviewer_remarks: e.target.value })}
                        placeholder="Record clinical review conclusion..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={screeningReviewBusy}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-bold text-white hover:bg-[#193B2B] cursor-pointer"
                  >
                    {screeningReviewBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Save Screening Review
                  </button>
                </form>
              </>
            )}
          </SurfaceCard>
        )}

        {/* TAB 5: VERIFIED BADGE PAYMENT VERIFICATION & DOCUMENTED ASSESSMENT */}
        {tab === 'badge' && (
          <SurfaceCard className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-[#1BA39C]" />
                <h2 className="text-base font-bold text-[#172B4D]">
                  ₹{feeAmount} Verified Badge ({validityDays}d Validity) & Practical Assessment
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={badge?.payment_verified === 1 ? 'Verified' : badge?.payment_status || 'Not Paid'} />
                <StatusBadge status={badge?.badge_status || 'Not Available'} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-4">
              <div>
                <span className="text-slate-500">Receipt / UTR Ref:</span>
                <strong className="block font-mono text-[#172B4D]">
                  {badge?.receipt_number || 'Not submitted'}
                  {badge?.transaction_ref ? ` (${badge.transaction_ref})` : ''}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Payment Verified:</span>
                <strong className="block text-[#172B4D]">
                  {badge?.payment_verified === 1
                    ? `Yes (${badge.payment_verifier_name || 'Admin'})`
                    : badge?.badge_status === 'Payment Pending'
                      ? 'Pending Admin Check'
                      : 'Not Yet'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Scheduled Slot:</span>
                <strong className="block text-[#172B4D]">
                  {badge?.slot_date ? `${badge.slot_date} (${badge.slot_time})` : 'Not scheduled'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Assessment Hub:</span>
                <strong className="block text-[#172B4D]">{badge?.assessment_centre || '—'}</strong>
              </div>
            </div>

            {/* Admin-Only Payment Evidence Verification Gate */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[#145DA0]" />
                  <h3 className="text-sm font-bold text-[#172B4D]">Step 1: Admin Payment Evidence Verification</h3>
                </div>
                {isAdmin && badge?.receipt_file_name && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDoc({
                        original_name: badge.receipt_original_name || 'Payment Receipt',
                        mime_type: badge.receipt_mime || 'image/png',
                        customUrl: `/api/badge/receipt/${userId}`,
                      })
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" /> Inspect Uploaded Receipt
                  </button>
                )}
              </div>

              {badge?.payment_verified === 1 ? (
                <p className="text-xs font-semibold text-emerald-800">
                  Payment evidence verified by Admin. Nurse can schedule and complete the practical competency assessment below.
                </p>
              ) : !badge?.transaction_ref && !badge?.receipt_number && !badge?.receipt_file_name ? (
                <p className="text-xs text-slate-500">Nurse has not submitted payment details or receipt yet.</p>
              ) : isAdmin ? (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Enter payment verification / reconciliation note (e.g., Matched UPI UTR in bank ledger)..."
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={paymentBusy}
                      onClick={() => void handleVerifyBadgePayment(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      {paymentBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Verify Payment & Unlock Slot Booking
                    </button>
                    <button
                      type="button"
                      disabled={paymentBusy}
                      onClick={() => void handleVerifyBadgePayment(false)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Reject Payment Evidence
                    </button>
                  </div>
                </div>
              ) : (
                <InlineNotice tone="info">
                  Financial payment verification is restricted to Admin operators. Once Admin verifies payment, Clinical Reviewers can record the practical assessment rubric below.
                </InlineNotice>
              )}
            </div>

            {badge?.payment_verified !== 1 ? (
              <InlineNotice tone="info">
                Practical competency assessment rubric unlocks once Admin verifies the ₹{feeAmount} payment evidence. Payment never auto-issues a badge.
              </InlineNotice>
            ) : (
              <form onSubmit={(e) => void handleBadgeAssessment(e)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {[
                    { key: 'score_knowledge', label: 'Knowledge (0–100)' },
                    { key: 'score_practical', label: 'Practical Skills (0–100)' },
                    { key: 'score_communication', label: 'Communication (0–100)' },
                    { key: 'score_safety', label: 'Patient Safety (0–100)' },
                  ].map((f) => (
                    <div key={f.key}>
                      <label className="mb-1 block text-xs font-semibold text-[#172B4D]">{f.label}</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={(assessForm as any)[f.key]}
                        onChange={(e) => setAssessForm({ ...assessForm, [f.key]: Number(e.target.value) })}
                        className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Assessment Outcome</label>
                    <select
                      value={assessForm.assessment_status}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAssessForm({
                          ...assessForm,
                          assessment_status: val,
                          badge_status:
                            val === 'Completed - Passed'
                              ? 'Verified'
                              : val === 'Under Assessment'
                                ? 'Under Assessment'
                                : 'Not Approved',
                        });
                      }}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="Under Assessment">Under Assessment</option>
                      <option value="Completed - Passed">Completed - Passed</option>
                      <option value="Completed - Retest Needed">Completed - Retest Needed</option>
                      <option value="Failed">Failed</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Badge Status Decision</label>
                    <select
                      value={assessForm.badge_status}
                      onChange={(e) => setAssessForm({ ...assessForm, badge_status: e.target.value })}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="Under Assessment">Under Assessment</option>
                      <option value="Verified">Verified (Award Badge for {validityDays}d)</option>
                      <option value="Not Approved">Not Approved</option>
                      <option value="Expired">Expired</option>
                      <option value="Suspended">Suspended</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Verification Level</label>
                    <select
                      value={assessForm.verification_level}
                      onChange={(e) => setAssessForm({ ...assessForm, verification_level: e.target.value })}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="Standard Home Care">Standard Home Care</option>
                      <option value="Post-Surgical & Senior Home Care">Post-Surgical & Senior Home Care</option>
                      <option value="Critical / Advanced Home Care">Critical / Advanced Home Care</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">
                    Approved Services Authorised on Badge
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {SERVICE_OPTIONS.map((svc) => {
                      const active = assessForm.approved_services.includes(svc);
                      return (
                        <button
                          key={svc}
                          type="button"
                          onClick={() => toggleApprovedService(svc)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                            active
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {svc}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Assessor Name</label>
                    <input
                      type="text"
                      value={assessForm.assessor_name}
                      onChange={(e) => setAssessForm({ ...assessForm, assessor_name: e.target.value })}
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                      Documented Assessor Notes (Required for Audit) *
                    </label>
                    <input
                      type="text"
                      required
                      value={assessForm.assessor_notes}
                      onChange={(e) => setAssessForm({ ...assessForm, assessor_notes: e.target.value })}
                      placeholder="Summarize original doc check and practical demonstration outcome..."
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={assessBusy}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    {assessBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Staff Assessment & Badge Status
                  </button>
                  {isAdmin && badge?.badge_status === 'Verified' && (
                    <button
                      type="button"
                      disabled={assessBusy}
                      onClick={() =>
                        setAssessForm((prev) => ({
                          ...prev,
                          badge_status: 'Suspended',
                          assessor_notes: prev.assessor_notes || 'Verified Badge suspended pending compliance audit.',
                        }))
                      }
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Prepare Badge Suspension
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* Admin Assessment Scheduling Control */}
            {isAdmin && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#172B4D]">Schedule / Reschedule Practical Assessment (Admin)</h3>
                <form onSubmit={(e) => void handleScheduleAssessmentByAdmin(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Date *</label>
                    <input
                      type="date"
                      required
                      value={scheduleForm.slot_date}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, slot_date: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Time Slot *</label>
                    <input
                      type="text"
                      required
                      value={scheduleForm.slot_time}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, slot_time: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Assessment Centre *</label>
                    <input
                      type="text"
                      required
                      value={scheduleForm.assessment_centre}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, assessment_centre: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Scheduling Audit Note *</label>
                    <input
                      type="text"
                      required
                      value={scheduleForm.reason}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, reason: e.target.value })}
                      placeholder="e.g., Scheduled practical tracheostomy & vitals competency assessment..."
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={scheduleBusy}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#145DA0] px-3 text-xs font-semibold text-white hover:bg-[#0F487D]"
                    >
                      {scheduleBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                      Schedule Slot
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Assessment History Timeline */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <h3 className="text-sm font-bold text-[#172B4D]">
                Assessment & Clinical Review History ({assessmentHistory.length})
              </h3>
              {assessmentHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No assessment or clinical review events recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {assessmentHistory.map((ev: any) => (
                    <div key={ev.id} className="py-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#172B4D]">{ev.action}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {new Date(ev.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[#4A5D75]">{ev.reason}</p>
                      <p className="text-[11px] text-slate-400">
                        By: {ev.actor_name} ({ev.actor_role})
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </SurfaceCard>
        )}

        {/* TAB 6: DUTIES & SUBSCRIPTION */}
        {tab === 'duties' && (
          <div className="space-y-4">
            {isAdmin && data?.subscription && (
              <SurfaceCard className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#172B4D]">Marketplace Subscription Entitlement</h2>
                    <p className="text-xs text-[#4A5D75]">
                      Current effective plan: <strong>{data.subscription.planName}</strong> • Used{' '}
                      {data.subscription.usedThisMonth}/
                      {data.subscription.monthlyLimit < 0 ? '∞' : data.subscription.monthlyLimit} this month (
                      {data.subscription.currentMonthIst} IST) • Resets {data.subscription.resetsOnLabel}.
                    </p>
                  </div>
                  <StatusBadge status={data.subscription.subscriptionStatus} />
                </div>

                <form onSubmit={(e) => void handleSaveSubscription(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Plan Tier</label>
                    <select
                      value={subForm.plan_code}
                      onChange={(e) => setSubForm({ ...subForm, plan_code: e.target.value as 'free' | 'pro' })}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    >
                      <option value="free">Nurse Free</option>
                      <option value="pro">Nurse Pro (Future-Ready)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Status</label>
                    <select
                      value={subForm.status}
                      onChange={(e) =>
                        setSubForm({ ...subForm, status: e.target.value as 'Active' | 'Expired' | 'Paused' })
                      }
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    >
                      <option value="Active">Active</option>
                      <option value="Expired">Expired (Reverts to Free)</option>
                      <option value="Paused">Paused</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Expiry Date (Optional)</label>
                    <input
                      type="date"
                      value={subForm.expires_at}
                      onChange={(e) => setSubForm({ ...subForm, expires_at: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={subBusy}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#145DA0] px-3 text-xs font-semibold text-white hover:bg-[#0F487D]"
                    >
                      {subBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                      Update Plan
                    </button>
                  </div>
                  <input
                    type="text"
                    value={subForm.notes}
                    onChange={(e) => setSubForm({ ...subForm, notes: e.target.value })}
                    placeholder="Admin audit note (subscriptions never bypass clinical verification or terminate active duties)..."
                    className="h-9 rounded-lg border border-slate-300 px-3 text-xs sm:col-span-4"
                  />
                </form>
              </SurfaceCard>
            )}

            <SurfaceCard className="p-5">
              <h2 className="text-base font-bold text-[#172B4D]">Marketplace Applications & Duty History</h2>
              {duties.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No marketplace applications or duty offers yet.</p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {duties.map((d: any) => (
                    <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <div>
                        <p className="font-bold text-[#172B4D]">
                          {d.duty_code} — {d.title}
                        </p>
                        <p className="text-xs text-[#4A5D75]">
                          {d.locality}, {d.city} • {d.shift_type} • Starts {d.start_date}
                        </p>
                      </div>
                      <StatusBadge status={d.status} />
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          </div>
        )}

        {/* TAB 7: AUDIT HISTORY */}
        {tab === 'audit' && (
          <SurfaceCard className="p-5">
            <h2 className="text-base font-bold text-[#172B4D]">Immutable Compliance Audit Trail</h2>
            <div className="mt-4 divide-y divide-slate-100">
              {auditLogs.map((log: any) => (
                <div key={log.id} className="py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#172B4D]">{log.action}</span>
                    <span className="font-mono text-slate-400">{new Date(log.created_at).toLocaleString()}</span>
                  </div>
                  <p className="mt-1 text-[#4A5D75]">{log.reason}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Recorded by: {log.actor_name} ({log.actor_role})
                  </p>
                </div>
              ))}
            </div>
          </SurfaceCard>
        )}

        {/* TAB 8: STRUCTURED ADMIN-TO-NURSE COMMUNICATION */}
        {tab === 'messages' && (
          <div className="space-y-4">
            {isAdmin ? (
              <SurfaceCard className="p-5 space-y-4">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#172B4D]">
                    <Mail className="h-4 w-4 text-[#145DA0]" /> Send Structured Platform Message to {user.full_name}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#4A5D75]">
                    All messages are categorized, delivered directly inside the nurse’s Alerts portal, and logged in the audit trail. Never include private family contact details.
                  </p>
                </div>
                <form onSubmit={(e) => void handleSendStructuredMessage(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Category *</label>
                    <select
                      value={msgForm.category}
                      onChange={(e) => setMsgForm({ ...msgForm, category: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold"
                    >
                      <option value="Additional Documents">Additional Documents</option>
                      <option value="Profile Corrections">Profile Corrections</option>
                      <option value="Verification">Verification</option>
                      <option value="Assessment">Assessment</option>
                      <option value="Application Status">Application Status</option>
                      <option value="Duty Offers">Duty Offers</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Related Duty (Optional)</label>
                    <select
                      value={msgForm.related_duty_id}
                      onChange={(e) => setMsgForm({ ...msgForm, related_duty_id: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
                    >
                      <option value="">None (General)</option>
                      {duties.map((d: any) => (
                        <option key={d.duty_id} value={d.duty_id}>
                          {d.duty_code} — {d.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Subject *</label>
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={msgForm.subject}
                      onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })}
                      placeholder="e.g., Please upload clear photo of Nursing Council Registration Certificate"
                      className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Message Body *</label>
                    <textarea
                      rows={3}
                      required
                      minLength={8}
                      value={msgForm.body}
                      onChange={(e) => setMsgForm({ ...msgForm, body: e.target.value })}
                      placeholder="Provide clear instructions for the nurse (do not include patient/family personal contact information)..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={msgBusy}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-xs font-semibold text-white hover:bg-[#0F487D]"
                    >
                      {msgBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      Send Structured Message
                    </button>
                  </div>
                </form>
              </SurfaceCard>
            ) : (
              <InlineNotice tone="info">
                Sending structured messages to nurses is restricted to Admin operators. Message history is shown below for clinical context.
              </InlineNotice>
            )}

            <SurfaceCard className="p-5">
              <h3 className="text-sm font-bold text-[#172B4D]">Structured Message History ({messages.length})</h3>
              {messages.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">No structured messages sent to this nurse yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {messages.map((m: any) => (
                    <div key={m.id} className="py-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={m.category} />
                          <span className="font-bold text-[#172B4D]">{m.subject}</span>
                          {m.duty_code && (
                            <span className="font-mono text-[11px] text-[#145DA0]">{m.duty_code}</span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-slate-400">
                          {new Date(m.created_at).toLocaleString()} • {m.is_read ? 'Read by Nurse' : 'Unread'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[#4A5D75] whitespace-pre-line">{m.body}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Sent by {m.sender_name} ({m.sender_role})
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          </div>
        )}
      </div>

      {modal && (
        <ConfirmModal
          open={modal.open}
          title={modal.title}
          description={modal.description}
          confirmLabel={modal.confirmLabel}
          tone={modal.tone}
          requireReason
          busy={modalBusy}
          onClose={() => setModal(null)}
          onConfirm={modal.onConfirm}
        />
      )}

      <PrivateFilePreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </WorkspaceShell>
  );
}
