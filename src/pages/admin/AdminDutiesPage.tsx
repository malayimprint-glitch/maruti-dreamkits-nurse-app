import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useSearch } from 'wouter';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  Handshake,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Stethoscope,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import {
  ConfirmModal,
  InlineNotice,
  SectionHeader,
  StatusBadge,
  SurfaceCard,
} from '@/components/ui-kit';
import { ServiceAreaMap, type SelectedLocation } from '@/components/maps/ServiceAreaMap';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/auth-context';
import { AdminSummaryTabs } from '@/pages/admin/AdminDashboardAndListPages';

interface MatchReportState {
  dutyId: number;
  dutyCode: string;
  riskClassification: string;
  weights: {
    experience: number;
    skill_evidence: number;
    qualifications: number;
    location: number;
    availability: number;
    performance: number;
  };
  summary: {
    totalCandidatesInspected: number;
    totalEligible: number;
    strongMatches: number;
    possibleMatches: number;
    clinicalReviewRequired: number;
    notEligible: number;
    shortlistedCount: number;
  };
  advisoryNotice?: string;
  candidates: any[];
}

export function AdminDutiesPage() {
  const { user, meta } = useAuth();
  const isAdmin = user?.role === 'admin';
  const searchString = useSearch();

  const resolveDutyTab = (qs: string): 'opportunities' | 'applications' | 'assignments' => {
    const q = new URLSearchParams(qs).get('tab');
    if (q === 'assignments' || q === 'applications' || q === 'opportunities') return q;
    return 'opportunities';
  };

  const [viewTab, setViewTab] = useState<'opportunities' | 'applications' | 'assignments'>(() =>
    resolveDutyTab(searchString || (typeof window !== 'undefined' ? window.location.search : ''))
  );
  const [summaryMetrics, setSummaryMetrics] = useState<any>(null);

  useEffect(() => {
    const q = new URLSearchParams(searchString).get('tab');
    if (q === 'assignments' || q === 'applications' || q === 'opportunities') {
      setViewTab(q);
    }
  }, [searchString]);

  const [duties, setDuties] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [assignmentStatusFilter, setAssignmentStatusFilter] = useState('All');
  const [appStatusFilter, setAppStatusFilter] = useState('All');
  const [appSearch, setAppSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'warning' | 'info'; text: string } | null>(null);

  // Create Care Opportunity form (including Risk Classification & Admin-only protected family details)
  const [form, setForm] = useState({
    title: '',
    care_type: 'General & Elderly Home Care',
    risk_classification: 'Basic Assistance',
    care_mode: '12-Hour Duty',
    duty_frequency: 'Continuous 12-Hour Shift',
    locality: '',
    city: 'Pune',
    lat: 18.5204 as number | null,
    lng: 73.8567 as number | null,
    shift_type: '12-Hour Day (8 AM – 8 PM)',
    start_date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    duration_days: 14,
    daily_payout: 1500,
    show_compensation: true,
    min_qualification: 'Any',
    min_experience_years: 0,
    required_skills: ['vital_signs', 'elderly_care'] as string[],
    require_verified_badge: false,
    require_police_verified: false,
    require_council_registration: false,
    require_skill_evidence: false,
    require_competency_assessment: false,
    care_notes: '',
    special_instructions: '',
    // Protected Admin-only fields (never shown to nurses or clinical reviewers)
    family_contact_name: '',
    family_phone: '',
    exact_address: '',
    patient_private_notes: '',
  });
  const [creating, setCreating] = useState(false);

  // Risk classification editor per duty (Admin & Clinical Reviewer)
  const [editingRiskDutyId, setEditingRiskDutyId] = useState<number | null>(null);
  const [riskForm, setRiskForm] = useState({
    risk_classification: 'Basic Assistance',
    require_verified_badge: false,
    require_police_verified: false,
    require_council_registration: false,
    require_skill_evidence: false,
    require_competency_assessment: false,
    special_instructions: '',
    clinical_review_status: 'Reviewed',
    clinical_review_notes: '',
  });
  const [riskBusy, setRiskBusy] = useState(false);

  // Two-stage matching workbench per duty
  const [matchBusyId, setMatchBusyId] = useState<number | null>(null);
  const [matchReports, setMatchReports] = useState<Record<number, MatchReportState>>({});
  const [classFilterByDuty, setClassFilterByDuty] = useState<Record<number, string>>({});

  // Clinical Reviewer candidate evaluation inline state
  const [clinicalDrafts, setClinicalDrafts] = useState<Record<string, { decision: string; remarks: string }>>({});
  const [clinicalBusyKey, setClinicalBusyKey] = useState<string | null>(null);

  // Candidate Admin Action Modal (Shortlist / Exclude / Request Evidence / Refer Clinical Review / Add Remark)
  const [candidateModal, setCandidateModal] = useState<{
    dutyId: number;
    candidate: any;
    action: 'shortlist' | 'exclude' | 'request_evidence' | 'refer_clinical_review' | 'add_remark';
    title: string;
    description: string;
    confirmLabel: string;
    tone: 'primary' | 'success' | 'warning' | 'danger';
    isOverride: boolean;
  } | null>(null);
  const [candidateActionBusy, setCandidateActionBusy] = useState(false);

  // Draft / Send Formal Duty Offer Modal
  const [offerModal, setOfferModal] = useState<{
    dutyId: number;
    dutyTitle: string;
    candidate: any;
    mode: 'draft' | 'send';
    offerConditions: string;
    expiresAt: string;
    adminNote: string;
  } | null>(null);
  const [offerBusy, setOfferBusy] = useState(false);

  // Family Agreement Modal
  const [familyModal, setFamilyModal] = useState<{
    offer: any;
    status: 'Agreed' | 'Declined' | 'Pending';
    notes: string;
  } | null>(null);
  const [familyBusy, setFamilyBusy] = useState(false);

  // Action modal for Admin transitions (Application Status / Formal Offer Send-Expire-Cancel / Final Confirm)
  const [actionModal, setActionModal] = useState<{
    offer: any;
    targetStatus: string;
    title: string;
    description: string;
    confirmLabel: string;
    tone: 'primary' | 'success' | 'warning' | 'danger';
    endpointType: 'status' | 'confirm' | 'formal';
    formalAction?: 'send' | 'expire' | 'cancel';
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const appParams = new URLSearchParams();
        if (appStatusFilter !== 'All') appParams.set('status', appStatusFilter);
        if (appSearch.trim()) appParams.set('q', appSearch.trim());

        const [dutiesRes, appsRes, asgRes, metricsRes] = await Promise.all([
          apiRequest('/api/admin/duties'),
          apiRequest(`/api/admin/marketplace/applications${appParams.toString() ? `?${appParams.toString()}` : ''}`),
          apiRequest('/api/assignments'),
          apiRequest('/api/admin/metrics'),
        ]);
        setDuties(dutiesRes.duties || []);
        setApplications(appsRes.applications || []);
        setAssignments(asgRes.assignments || []);
        setSummaryMetrics(metricsRes.metrics || null);
      } else {
        const [dutiesRes, asgRes, metricsRes] = await Promise.all([
          apiRequest('/api/admin/duties'),
          apiRequest('/api/assignments'),
          apiRequest('/api/admin/metrics'),
        ]);
        setDuties(dutiesRes.duties || []);
        setApplications([]);
        setAssignments(asgRes.assignments || []);
        setSummaryMetrics(metricsRes.metrics || null);
      }
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load care opportunities.' });
    } finally {
      setLoading(false);
    }
  }, [isAdmin, appStatusFilter, appSearch]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(t);
  }, [load]);

  const handleLocationSelected = (loc: SelectedLocation) => {
    setForm((prev) => ({
      ...prev,
      locality: loc.locality || loc.formattedAddress || prev.locality,
      city: loc.city || prev.city,
      lat: loc.lat,
      lng: loc.lng,
    }));
  };

  const handleCreateDuty = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setNotice(null);
    try {
      const res = await apiRequest('/api/admin/duties', { method: 'POST', body: form });
      setShowCreate(false);
      setNotice({
        tone: 'success',
        text: `Care opportunity ${res.duty?.duty_code || ''} (${res.duty?.risk_classification || form.risk_classification}) published. Notified ${res.notifiedCount ?? 0} eligible Approved nurse(s). Family contact details remain strictly Admin-only.`,
      });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not create opportunity.' });
    } finally {
      setCreating(false);
    }
  };

  const openRiskEditor = (duty: any) => {
    if (editingRiskDutyId === duty.id) {
      setEditingRiskDutyId(null);
      return;
    }
    setEditingRiskDutyId(duty.id);
    setRiskForm({
      risk_classification: duty.risk_classification || 'Basic Assistance',
      require_verified_badge: Boolean(duty.require_verified_badge),
      require_police_verified: Boolean(duty.require_police_verified),
      require_council_registration: Boolean(duty.require_council_registration),
      require_skill_evidence: Boolean(duty.require_skill_evidence),
      require_competency_assessment: Boolean(duty.require_competency_assessment),
      special_instructions: duty.special_instructions || '',
      clinical_review_status: duty.clinical_review_status || 'Reviewed',
      clinical_review_notes: '',
    });
  };

  const handleSaveRiskClassification = async (e: FormEvent, dutyId: number) => {
    e.preventDefault();
    setRiskBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/duties/${dutyId}/risk`, {
        method: 'PATCH',
        body: riskForm,
      });
      setEditingRiskDutyId(null);
      setNotice({
        tone: 'success',
        text: 'Care opportunity risk classification and clinical requirements updated and audited.',
      });
      await load();
      if (matchReports[dutyId]) {
        await handleRunMatch(dutyId);
      }
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not update risk classification.' });
    } finally {
      setRiskBusy(false);
    }
  };

  const handleRunMatch = async (dutyId: number) => {
    setMatchBusyId(dutyId);
    setNotice(null);
    try {
      const res = await apiRequest(`/api/admin/duties/${dutyId}/match`, { method: 'POST' });
      setMatchReports((prev) => ({
        ...prev,
        [dutyId]: {
          dutyId: res.duty?.id || dutyId,
          dutyCode: res.duty?.duty_code || '',
          riskClassification: res.duty?.risk_classification || 'Basic Assistance',
          weights: res.weights,
          summary: res.summary,
          advisoryNotice: res.advisoryNotice,
          candidates: res.candidates || [],
        },
      }));
      if (!classFilterByDuty[dutyId]) {
        setClassFilterByDuty((prev) => ({ ...prev, [dutyId]: 'All' }));
      }
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Two-stage matching evaluation failed.' });
    } finally {
      setMatchBusyId(null);
    }
  };

  const openCandidateActionModal = (
    dutyId: number,
    candidate: any,
    action: 'shortlist' | 'exclude' | 'request_evidence' | 'refer_clinical_review' | 'add_remark'
  ) => {
    const isOverride =
      action === 'shortlist' &&
      !['Strong Match', 'Possible Match'].includes(candidate.classification);

    const map: Record<
      typeof action,
      { title: string; description: string; confirmLabel: string; tone: 'primary' | 'success' | 'warning' | 'danger' }
    > = {
      shortlist: {
        title: isOverride
          ? `Manual Override — Shortlist ${candidate.fullName}`
          : `Shortlist Candidate: ${candidate.fullName}`,
        description: isOverride
          ? `This nurse is currently classified as "${candidate.classification}". Shortlisting applies a manual Admin override and requires a documented written reason in the audit trail.`
          : 'Marks this nurse as Shortlisted in the Admin Matching Workbench and records your rationale in the audit log.',
        confirmLabel: isOverride ? 'Confirm Override & Shortlist' : 'Shortlist Candidate',
        tone: isOverride ? 'warning' : 'success',
      },
      exclude: {
        title: `Exclude Candidate: ${candidate.fullName}`,
        description: 'Excludes this nurse from consideration for this care opportunity with a documented reason.',
        confirmLabel: 'Exclude Candidate',
        tone: 'danger',
      },
      request_evidence: {
        title: `Request Supporting Evidence: ${candidate.fullName}`,
        description: 'Sends a structured Admin message and notification asking the nurse for additional skill evidence or documents.',
        confirmLabel: 'Send Evidence Request',
        tone: 'warning',
      },
      refer_clinical_review: {
        title: `Refer to Clinical Reviewer: ${candidate.fullName}`,
        description: 'Flags this candidate for Clinical Reviewer competency assessment before any duty offer is issued.',
        confirmLabel: 'Refer to Clinical Review',
        tone: 'primary',
      },
      add_remark: {
        title: `Add Internal Coordinator Remark: ${candidate.fullName}`,
        description: 'Saves an internal Admin matching remark against this candidate for this care opportunity.',
        confirmLabel: 'Save Remark',
        tone: 'primary',
      },
    };

    setCandidateModal({
      dutyId,
      candidate,
      action,
      isOverride,
      ...map[action],
    });
  };

  const handleCandidateActionConfirm = async (reason: string) => {
    if (!candidateModal) return;
    setCandidateActionBusy(true);
    setNotice(null);
    try {
      await apiRequest(
        `/api/admin/duties/${candidateModal.dutyId}/candidates/${candidateModal.candidate.nurseId}/action`,
        {
          method: 'POST',
          body: {
            action: candidateModal.action,
            reason,
            isOverride: candidateModal.isOverride,
          },
        }
      );
      setNotice({
        tone: 'success',
        text: `Recorded "${candidateModal.action.replace(/_/g, ' ')}" for ${candidateModal.candidate.fullName}.`,
      });
      const targetDutyId = candidateModal.dutyId;
      setCandidateModal(null);
      await handleRunMatch(targetDutyId);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not record candidate action.' });
    } finally {
      setCandidateActionBusy(false);
    }
  };

  const handleClinicalReviewSubmit = async (dutyId: number, candidate: any) => {
    const key = `${dutyId}-${candidate.nurseId}`;
    const draft = clinicalDrafts[key] || {
      decision: 'Recommend Approval',
      remarks: '',
    };
    if (draft.remarks.trim().length < 5) {
      setNotice({
        tone: 'error',
        text: 'Clinical review remarks are required (minimum 5 characters).',
      });
      return;
    }
    setClinicalBusyKey(key);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/duties/${dutyId}/clinical-review/${candidate.nurseId}`, {
        method: 'POST',
        body: {
          decision: draft.decision,
          remarks: draft.remarks.trim(),
        },
      });
      setNotice({
        tone: 'success',
        text: `Clinical review "${draft.decision}" recorded for ${candidate.fullName}.`,
      });
      setClinicalDrafts((prev) => ({ ...prev, [key]: { decision: draft.decision, remarks: '' } }));
      await handleRunMatch(dutyId);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to submit clinical review.' });
    } finally {
      setClinicalBusyKey(null);
    }
  };

  const openFormalOfferModal = (duty: any, candidate: any, mode: 'draft' | 'send') => {
    const defaultExpiry = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().slice(0, 16);
    setOfferModal({
      dutyId: duty.id,
      dutyTitle: `${duty.duty_code} — ${duty.title}`,
      candidate,
      mode,
      offerConditions:
        duty.special_instructions ||
        'Standard Maruti Dreamkits home-care protocol applies. Exact patient address is shared only after family agreement and final Admin confirmation.',
      expiresAt: defaultExpiry,
      adminNote: `Two-stage classification: ${candidate.classification}. ${candidate.locationCompatibility}.`,
    });
  };

  const handleSubmitFormalOffer = async (e: FormEvent) => {
    e.preventDefault();
    if (!offerModal) return;
    setOfferBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest(`/api/admin/duties/${offerModal.dutyId}/offer`, {
        method: 'POST',
        body: {
          nurseId: offerModal.candidate.nurseId,
          mode: offerModal.mode,
          distanceKm: offerModal.candidate.distanceKm,
          matchReason: offerModal.candidate.rationale,
          offerConditions: offerModal.offerConditions.trim(),
          expiresAt: offerModal.expiresAt ? new Date(offerModal.expiresAt).toISOString() : undefined,
          adminNote: offerModal.adminNote.trim(),
        },
      });
      setNotice({
        tone: 'success',
        text:
          res.message ||
          (offerModal.mode === 'draft'
            ? `Draft duty offer saved for ${offerModal.candidate.fullName} (hidden from nurse until sent).`
            : `Formal duty offer sent to ${offerModal.candidate.fullName}.`),
      });
      const dId = offerModal.dutyId;
      setOfferModal(null);
      await load();
      if (matchReports[dId]) {
        await handleRunMatch(dId);
      }
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Failed to save duty offer.' });
    } finally {
      setOfferBusy(false);
    }
  };

  const handleSaveFamilyAgreement = async (e: FormEvent) => {
    e.preventDefault();
    if (!familyModal) return;
    setFamilyBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/duties/offers/${familyModal.offer.id}/family-agreement`, {
        method: 'POST',
        body: {
          status: familyModal.status,
          notes: familyModal.notes.trim(),
        },
      });
      setNotice({
        tone: 'success',
        text: `Family agreement marked "${familyModal.status}" for ${familyModal.offer.nurse_name}.`,
      });
      setFamilyModal(null);
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to record family agreement.' });
    } finally {
      setFamilyBusy(false);
    }
  };

  const handleConfirmModalAction = async (reason: string) => {
    if (!actionModal) return;
    setActionBusy(true);
    setNotice(null);
    try {
      if (actionModal.endpointType === 'confirm') {
        await apiRequest(`/api/admin/duties/offers/${actionModal.offer.id}/confirm`, {
          method: 'POST',
          body: { reason },
        });
      } else if (actionModal.endpointType === 'formal' && actionModal.formalAction) {
        await apiRequest(`/api/admin/duties/offers/${actionModal.offer.id}/formal-action`, {
          method: 'POST',
          body: { action: actionModal.formalAction, reason },
        });
      } else {
        await apiRequest(`/api/admin/duties/offers/${actionModal.offer.id}/status`, {
          method: 'POST',
          body: { status: actionModal.targetStatus, reason },
        });
      }
      setNotice({
        tone: 'success',
        text: `Updated ${actionModal.offer.nurse_name} to "${actionModal.targetStatus}".`,
      });
      setActionModal(null);
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to complete action.' });
    } finally {
      setActionBusy(false);
    }
  };

  const openTransitionModal = (
    offer: any,
    targetStatus: string,
    formalAction?: 'send' | 'expire' | 'cancel'
  ) => {
    if (formalAction) {
      const formalMap = {
        send: {
          title: `Send Draft Offer to ${offer.nurse_name}`,
          description:
            'Dispatches this draft offer to the nurse immediately. The nurse will be able to review conditions and accept or decline.',
          confirmLabel: 'Send Formal Offer',
          tone: 'primary' as const,
        },
        expire: {
          title: `Mark Offer Expired: ${offer.nurse_name}`,
          description: 'Marks this formal duty offer as Expired and closes nurse response buttons.',
          confirmLabel: 'Mark Expired',
          tone: 'warning' as const,
        },
        cancel: {
          title: `Cancel Duty Offer: ${offer.nurse_name}`,
          description: 'Cancels this formal duty offer and notifies the nurse with your coordinator reason.',
          confirmLabel: 'Cancel Offer',
          tone: 'danger' as const,
        },
      };
      setActionModal({
        offer,
        targetStatus:
          formalAction === 'send' ? 'Sent' : formalAction === 'expire' ? 'Expired' : 'Cancelled',
        endpointType: 'formal',
        formalAction,
        ...formalMap[formalAction],
      });
      return;
    }

    const familyAgreed = offer.family_agreement_status === 'Agreed';
    const config: Record<
      string,
      {
        title: string;
        description: string;
        confirmLabel: string;
        tone: 'primary' | 'success' | 'warning' | 'danger';
        endpointType: 'status' | 'confirm';
      }
    > = {
      'Under Admin Review': {
        title: `Move to Under Admin Review: ${offer.nurse_name}`,
        description:
          'Marks this nurse application as actively under Admin coordinator review and notifies the nurse.',
        confirmLabel: 'Mark Under Review',
        tone: 'primary',
        endpointType: 'status',
      },
      Shortlisted: {
        title: `Shortlist Nurse: ${offer.nurse_name}`,
        description:
          'Marks this nurse as Shortlisted for the care opportunity and sends a shortlist notification.',
        confirmLabel: 'Confirm Shortlist',
        tone: 'success',
        endpointType: 'status',
      },
      'Not Selected': {
        title: `Mark Not Selected: ${offer.nurse_name}`,
        description:
          'Closes this nurse application as Not Selected and shares your coordinator remarks.',
        confirmLabel: 'Mark Not Selected',
        tone: 'danger',
        endpointType: 'status',
      },
      'Duty Offer Received': {
        title: `Send Formal Duty Offer to ${offer.nurse_name}`,
        description:
          'Dispatches a formal Duty Offer (status: Sent) to this nurse. Family identity and residential address remain protected.',
        confirmLabel: 'Send Formal Offer',
        tone: 'primary',
        endpointType: 'status',
      },
      'Assignment Confirmed': {
        title: `Confirm Final Assignment: ${offer.nurse_name}`,
        description: familyAgreed
          ? 'Family Agreement is recorded as Agreed. Confirming marks this assignment final, updates the care opportunity to Assigned, and notifies the nurse.'
          : 'WARNING: Family Agreement is NOT yet marked Agreed. Record Family Agreement first, or confirmation will be blocked to protect care governance.',
        confirmLabel: 'Confirm Final Assignment',
        tone: familyAgreed ? 'success' : 'warning',
        endpointType: 'confirm',
      },
    };
    const c = config[targetStatus];
    if (!c) return;
    setActionModal({ offer, targetStatus, ...c });
  };

  const renderOfferActions = (o: any, dutyStatus?: string) => {
    if (!isAdmin) {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href={`/admin/applications/${o.nurse_id}`}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-50"
          >
            Nurse Dossier <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      );
    }

    const isDutyAssigned = dutyStatus === 'Assigned';
    const formalStatus = o.offer_status || '';
    const isDraft = formalStatus === 'Draft';
    const isFormalActive = ['Sent', 'Viewed', 'Accepted'].includes(formalStatus);
    const isClosedFormal = ['Expired', 'Cancelled', 'Assignment Confirmed'].includes(formalStatus);

    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Link
          href={`/admin/applications/${o.nurse_id}`}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-50"
        >
          Dossier <ExternalLink className="h-3 w-3" />
        </Link>

        {isDraft && !isDutyAssigned && (
          <button
            type="button"
            onClick={() => openTransitionModal(o, 'Sent', 'send')}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#145DA0] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0F487D]"
          >
            <Send className="h-3 w-3" /> Send Draft Offer
          </button>
        )}

        {o.status === 'Submitted' && !isDraft && (
          <button
            type="button"
            onClick={() => openTransitionModal(o, 'Under Admin Review')}
            className="inline-flex h-8 items-center rounded-lg border border-[#145DA0] bg-white px-2.5 text-[11px] font-semibold text-[#145DA0] hover:bg-[#E8F4FB]"
          >
            Under Review
          </button>
        )}

        {['Submitted', 'Under Admin Review', 'Not Selected'].includes(o.status) && !isDutyAssigned && !isDraft && (
          <button
            type="button"
            onClick={() => openTransitionModal(o, 'Shortlisted')}
            className="inline-flex h-8 items-center rounded-lg bg-[#1BA39C] px-2.5 text-[11px] font-semibold text-white hover:bg-[#158882]"
          >
            Shortlist
          </button>
        )}

        {['Submitted', 'Under Admin Review', 'Shortlisted', 'Declined', 'Withdrawn'].includes(o.status) &&
          !isDutyAssigned &&
          !isDraft && (
            <button
              type="button"
              onClick={() => openTransitionModal(o, 'Duty Offer Received')}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#145DA0] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0F487D]"
            >
              <Send className="h-3 w-3" /> Send Duty Offer
            </button>
          )}

        {(o.status === 'Accepted' || formalStatus === 'Accepted' || isFormalActive) && !isDutyAssigned && (
          <button
            type="button"
            onClick={() =>
              setFamilyModal({
                offer: o,
                status: (o.family_agreement_status as any) === 'Agreed' ? 'Agreed' : 'Agreed',
                notes: o.family_agreement_notes || '',
              })
            }
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-teal-300 bg-teal-50 px-2.5 text-[11px] font-semibold text-teal-900 hover:bg-teal-100"
          >
            <Handshake className="h-3.5 w-3.5" /> Family Agreement
          </button>
        )}

        {(o.status === 'Accepted' || formalStatus === 'Accepted') && !isDutyAssigned && (
          <button
            type="button"
            onClick={() => openTransitionModal(o, 'Assignment Confirmed')}
            className={`inline-flex h-8 items-center gap-1 rounded-lg px-3 text-[11px] font-semibold text-white ${
              o.family_agreement_status === 'Agreed'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {o.family_agreement_status === 'Agreed'
              ? 'Confirm Final Assignment'
              : 'Confirm (Needs Family Agreement)'}
          </button>
        )}

        {(isDraft || isFormalActive) && !isDutyAssigned && !isClosedFormal && (
          <>
            <button
              type="button"
              onClick={() => openTransitionModal(o, 'Expired', 'expire')}
              className="inline-flex h-8 items-center rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
            >
              Mark Expired
            </button>
            <button
              type="button"
              onClick={() => openTransitionModal(o, 'Cancelled', 'cancel')}
              className="inline-flex h-8 items-center rounded-lg border border-red-200 bg-red-50 px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
            >
              Cancel Offer
            </button>
          </>
        )}

        {['Submitted', 'Under Admin Review', 'Shortlisted'].includes(o.status) && !isDutyAssigned && !isDraft && (
          <button
            type="button"
            onClick={() => openTransitionModal(o, 'Not Selected')}
            className="inline-flex h-8 items-center rounded-lg border border-red-200 bg-red-50 px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
          >
            Not Selected
          </button>
        )}
      </div>
    );
  };

  const pendingReviewAppsCount = applications.filter((a) =>
    ['Submitted', 'Under Admin Review', 'Shortlisted', 'Accepted'].includes(a.status)
  ).length;

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title={
            isAdmin
              ? 'Admin Marketplace: Care Opportunities, Matching & Duty Offers'
              : 'Clinical Review Desk: Care Opportunity Risk & Candidate Evaluation'
          }
          subtitle={
            isAdmin
              ? 'Classify care risk, run two-stage nurse matching, collaborate with Clinical Reviewers, draft/send formal duty offers, record family agreement, and confirm final assignments.'
              : 'Inspect masked care opportunities, update clinical risk classifications, review two-stage candidate eligibility, and submit clinical competency recommendations.'
          }
          action={
            isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setViewTab('opportunities');
                  setShowCreate((v) => !v);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-sm font-bold text-white hover:bg-[#193B2B] cursor-pointer"
              >
                <Plus className="h-4 w-4" /> {showCreate ? 'Close Form' : 'New Care Opportunity'}
              </button>
            ) : undefined
          }
        />

        {/* Shared Top Summary Tabs with Live Counts */}
        <AdminSummaryTabs
          metrics={summaryMetrics}
          activeTab={viewTab === 'assignments' ? 'active_assignments' : 'open_requests'}
        />

        {/* Workspace Switcher */}
        <div className="flex flex-wrap gap-2 border-b border-[#DCE8DF] pb-3">
          <button
            type="button"
            onClick={() => setViewTab('opportunities')}
            className={`min-h-[40px] rounded-xl border px-4 text-xs font-bold transition-colors cursor-pointer ${
              viewTab === 'opportunities'
                ? 'border-[#214C38] bg-[#214C38] text-white'
                : 'border-[#DCE8DF] bg-white text-[#4A5A52] hover:bg-[#F8F7F1]'
            }`}
          >
            Care Opportunities & Two-Stage Matching ({duties.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setViewTab('applications')}
              className={`min-h-[40px] rounded-xl border px-4 text-xs font-bold transition-colors cursor-pointer ${
                viewTab === 'applications'
                  ? 'border-[#214C38] bg-[#214C38] text-white'
                  : 'border-[#DCE8DF] bg-white text-[#4A5A52] hover:bg-[#F8F7F1]'
              }`}
            >
              Nurse Applications & Formal Offers ({applications.length})
              {pendingReviewAppsCount > 0 ? ` • ${pendingReviewAppsCount} Actionable` : ''}
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewTab('assignments')}
            className={`min-h-[40px] rounded-xl border px-4 text-xs font-bold transition-colors cursor-pointer ${
              viewTab === 'assignments'
                ? 'border-[#214C38] bg-[#214C38] text-white'
                : 'border-[#DCE8DF] bg-white text-[#4A5A52] hover:bg-[#F8F7F1]'
            }`}
          >
            Confirmed Assignments & Care Oversight ({assignments.length})
          </button>
        </div>

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {/* CREATE OPPORTUNITY FORM (ADMIN ONLY) */}
        {isAdmin && showCreate && viewTab === 'opportunities' && (
          <SurfaceCard className="p-6">
            <h2 className="text-base font-bold text-[#172B4D]">Publish Masked Home-Care Opportunity</h2>
            <p className="mt-0.5 text-xs text-[#4A5D75]">
              Classify clinical risk and define masked scope for eligible Approved nurses. Protected family details below remain strictly Admin-only (hidden from both nurses and Clinical Reviewers).
            </p>
            <form onSubmit={(e) => void handleCreateDuty(e)} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Opportunity Title *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., Post-Operative Mobility & Vitals Home Nursing"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Risk Classification *</label>
                  <select
                    value={form.risk_classification}
                    onChange={(e) => {
                      const rc = e.target.value;
                      setForm({
                        ...form,
                        risk_classification: rc,
                        require_skill_evidence: rc !== 'Basic Assistance' ? true : form.require_skill_evidence,
                        require_competency_assessment:
                          rc === 'High-Risk Clinical Care' ? true : form.require_competency_assessment,
                      });
                    }}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-[#172B4D]"
                  >
                    {(meta?.dutyRiskClassifications || [
                      'Basic Assistance',
                      'Moderate Care',
                      'High-Risk Clinical Care',
                    ]).map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Care Category</label>
                  <select
                    value={form.care_type}
                    onChange={(e) => setForm({ ...form, care_type: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option>General & Elderly Home Care</option>
                    <option>Post-Surgical Recovery</option>
                    <option>Palliative Care</option>
                    <option>Paediatric & Dementia Care</option>
                    <option>High-Acuity / Airway & Tube Care</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Care Mode *</label>
                  <select
                    value={form.care_mode}
                    onChange={(e) => setForm({ ...form, care_mode: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {(meta?.careModes || [
                      'Visiting Nurse',
                      'Day Duty',
                      'Night Duty',
                      '12-Hour Duty',
                      '24-Hour Duty',
                      'Live-in Care',
                      'Short-term Recovery Care',
                      'Long-term Home Care',
                    ]).map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Duty Frequency *</label>
                  <select
                    value={form.duty_frequency}
                    onChange={(e) => setForm({ ...form, duty_frequency: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {(meta?.dutyFrequencies || [
                      'One-time Visit',
                      'Daily Visits',
                      'Weekly Schedule',
                      'Continuous 12-Hour Shift',
                      'Continuous 24-Hour Shift',
                      'Live-in Full-time',
                      'Short-term Recovery (2–14 days)',
                      'Long-term Home Care (1+ month)',
                    ]).map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Shift Timing</label>
                  <select
                    value={form.shift_type}
                    onChange={(e) => setForm({ ...form, shift_type: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option>Morning Visit (9 AM – 11 AM)</option>
                    <option>Day Shift (8h)</option>
                    <option>12-Hour Day (8 AM – 8 PM)</option>
                    <option>12-Hour Night (8 PM – 8 AM)</option>
                    <option>24-Hour Live-in</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">General Locality (Masked) *</label>
                  <input
                    type="text"
                    required
                    value={form.locality}
                    onChange={(e) => setForm({ ...form, locality: e.target.value })}
                    placeholder="e.g., Baner, Kothrud, Aundh"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">City *</label>
                  <input
                    type="text"
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Start *</label>
                    <input
                      type="date"
                      required
                      value={form.start_date}
                      onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                      className="h-10 w-full rounded-lg border border-slate-300 px-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Days</label>
                    <input
                      type="number"
                      min={1}
                      value={form.duration_days}
                      onChange={(e) => setForm({ ...form, duration_days: Number(e.target.value) })}
                      className="h-10 w-full rounded-lg border border-slate-300 px-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">₹ / Day</label>
                    <input
                      type="number"
                      min={200}
                      value={form.daily_payout}
                      onChange={(e) => setForm({ ...form, daily_payout: Number(e.target.value) })}
                      className="h-10 w-full rounded-lg border border-slate-300 px-2 font-mono text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Minimum Qualification</label>
                  <select
                    value={form.min_qualification}
                    onChange={(e) => setForm({ ...form, min_qualification: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="Any">Any Qualified Nurse</option>
                    <option value="ANM">ANM or higher</option>
                    <option value="GNM">GNM or higher</option>
                    <option value="B.Sc. Nursing">B.Sc. Nursing or higher</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Min Experience (Years)</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={0.5}
                    value={form.min_experience_years}
                    onChange={(e) => setForm({ ...form, min_experience_years: Number(e.target.value) })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D]">
                    <input
                      type="checkbox"
                      checked={form.show_compensation}
                      onChange={(e) => setForm({ ...form, show_compensation: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                    />
                    Approved to display approx. ₹/day to nurses
                  </label>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">
                  Pin General Locality on Map (for approximate distance eligibility)
                </label>
                <ServiceAreaMap
                  lat={form.lat}
                  lng={form.lng}
                  showRadius={false}
                  placeholder="Search general locality (e.g., Baner, Pune)"
                  onSelectLocation={handleLocationSelected}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">Required Clinical Skills</label>
                <div className="flex flex-wrap gap-1.5">
                  {(meta?.skills || []).map((s) => {
                    const active = form.required_skills.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            required_skills: active
                              ? prev.required_skills.filter((id) => id !== s.id)
                              : [...prev.required_skills, s.id],
                          }))
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                          active
                            ? 'border-[#145DA0] bg-[#E8F4FB] text-[#145DA0]'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {s.label}
                        {s.highRisk ? ' *' : ''}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  * High-risk clinical skills require Clinical Reviewer competency sign-off before a nurse is ranked eligible.
                </p>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                      General Care Requirements (Masked — Shown to Eligible Nurses)
                    </label>
                    <textarea
                      rows={2}
                      value={form.care_notes}
                      onChange={(e) => setForm({ ...form, care_notes: e.target.value })}
                      placeholder="General care scope only. NEVER include patient/family name, phone, or exact house address."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                      Special Clinical Instructions (Masked — Shown on Offer & Opportunity)
                    </label>
                    <textarea
                      rows={2}
                      value={form.special_instructions}
                      onChange={(e) => setForm({ ...form, special_instructions: e.target.value })}
                      placeholder="e.g., Strict aseptic dressing protocol, suction machine readiness, handover chart required."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D]">
                    <input
                      type="checkbox"
                      checked={form.require_verified_badge}
                      onChange={(e) => setForm({ ...form, require_verified_badge: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                    />
                    Require Verified Badge
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D]">
                    <input
                      type="checkbox"
                      checked={form.require_police_verified}
                      onChange={(e) => setForm({ ...form, require_police_verified: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                    />
                    Require Police Clearance Verified
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D]">
                    <input
                      type="checkbox"
                      checked={form.require_council_registration}
                      onChange={(e) => setForm({ ...form, require_council_registration: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                    />
                    Require Nursing Registration
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D]">
                    <input
                      type="checkbox"
                      checked={form.require_skill_evidence}
                      onChange={(e) => setForm({ ...form, require_skill_evidence: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                    />
                    Require Supporting Skill Evidence
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D]">
                    <input
                      type="checkbox"
                      checked={form.require_competency_assessment}
                      onChange={(e) => setForm({ ...form, require_competency_assessment: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                    />
                    Require Clinical Competency Assessment
                  </label>
                </div>
              </div>

              {/* Strictly Admin-Only Protected Family Details */}
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <Lock className="h-4 w-4" />
                  Admin-Only Protected Family & Patient Details (Strictly Masked — Never Returned to Nurse or Clinical Reviewer APIs)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={form.family_contact_name}
                    onChange={(e) => setForm({ ...form, family_contact_name: e.target.value })}
                    placeholder="Family Contact Name (Admin only)"
                    className="h-9 rounded-lg border border-amber-200 bg-white px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={form.family_phone}
                    onChange={(e) => setForm({ ...form, family_phone: e.target.value })}
                    placeholder="Family Mobile Number (Admin only)"
                    className="h-9 rounded-lg border border-amber-200 bg-white px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={form.exact_address}
                    onChange={(e) => setForm({ ...form, exact_address: e.target.value })}
                    placeholder="Exact Residential Flat / Street Address (Admin only)"
                    className="h-9 rounded-lg border border-amber-200 bg-white px-3 text-xs sm:col-span-2"
                  />
                  <textarea
                    rows={2}
                    value={form.patient_private_notes}
                    onChange={(e) => setForm({ ...form, patient_private_notes: e.target.value })}
                    placeholder="Confidential patient medical records / family preferences (Admin only)"
                    className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs sm:col-span-2"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D]"
                >
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Publish Opportunity & Notify Eligible Nurses
                </button>
              </div>
            </form>
          </SurfaceCard>
        )}

        {/* TAB 1: CARE OPPORTUNITIES & TWO-STAGE MATCHING WORKBENCH */}
        {viewTab === 'opportunities' && (
          <>
            {loading ? (
              <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading care opportunities...
              </div>
            ) : (
              <div className="space-y-5">
                {duties.map((duty) => {
                  const report = matchReports[duty.id];
                  const activeFilter = classFilterByDuty[duty.id] || 'All';
                  const filteredCandidates = (report?.candidates || []).filter(
                    (c) => activeFilter === 'All' || c.classification === activeFilter
                  );

                  return (
                    <SurfaceCard key={duty.id} className="space-y-4 p-5">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#1BA39C]">{duty.duty_code}</span>
                            <StatusBadge status={duty.status} />
                            <StatusBadge status={duty.risk_classification || 'Basic Assistance'} />
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-[#172B4D]">
                              {duty.care_mode || duty.shift_type}
                            </span>
                            {duty.require_verified_badge === 1 && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                <Award className="h-3 w-3" /> Verified Badge
                              </span>
                            )}
                            {duty.require_competency_assessment === 1 && (
                              <span className="inline-flex items-center gap-1 rounded bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-800">
                                <Stethoscope className="h-3 w-3" /> Competency Check
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 text-base font-bold text-[#172B4D]">{duty.title}</h3>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4A5D75]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#145DA0]" /> {duty.locality}, {duty.city}
                            </span>
                            <span>{duty.shift_type}</span>
                            <span>{duty.duty_frequency}</span>
                            <span>
                              Starts {duty.start_date} ({duty.duration_days} days)
                            </span>
                            <span className="font-mono font-bold text-[#172B4D]">₹{duty.daily_payout}/day</span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openRiskEditor(duty)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
                          >
                            <ShieldAlert className="h-3.5 w-3.5 text-[#145DA0]" />
                            {editingRiskDutyId === duty.id ? 'Close Risk Setup' : 'Risk & Clinical Rules'}
                          </button>

                          <button
                            type="button"
                            disabled={matchBusyId === duty.id}
                            onClick={() => void handleRunMatch(duty.id)}
                            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#1BA39C] bg-[#E8F7F6] px-3.5 text-xs font-semibold text-[#116E69] hover:bg-[#d8f1ef]"
                          >
                            {matchBusyId === duty.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                            )}
                            {report ? 'Refresh Two-Stage Match' : 'Run Two-Stage Matching'}
                          </button>
                        </div>
                      </div>

                      {duty.care_notes && (
                        <p className="rounded-lg bg-slate-50 p-3 text-xs text-[#4A5D75]">{duty.care_notes}</p>
                      )}
                      {duty.special_instructions && (
                        <p className="rounded-lg border border-blue-100 bg-[#F0F7FC] p-3 text-xs text-[#145DA0]">
                          <strong>Special Clinical Instructions:</strong> {duty.special_instructions}
                        </p>
                      )}

                      {isAdmin && (duty.family_contact_name || duty.family_phone || duty.exact_address) && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs text-amber-900">
                          <span className="inline-flex items-center gap-1 font-bold">
                            <Lock className="h-3.5 w-3.5" /> Admin-Only Family Brief:
                          </span>{' '}
                          {duty.family_contact_name || '—'}
                          {duty.family_phone ? ` • ${duty.family_phone}` : ''}
                          {duty.exact_address ? ` • ${duty.exact_address}` : ''}
                        </div>
                      )}

                      {/* INLINE RISK CLASSIFICATION & CLINICAL REQUIREMENTS EDITOR */}
                      {editingRiskDutyId === duty.id && (
                        <form
                          onSubmit={(e) => void handleSaveRiskClassification(e, duty.id)}
                          className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4"
                        >
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#172B4D]">
                              Risk Classification & Clinical Governance ({duty.duty_code})
                            </p>
                            <StatusBadge status={duty.clinical_review_status || 'Not Required'} />
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                                Care Risk Classification
                              </label>
                              <select
                                value={riskForm.risk_classification}
                                onChange={(e) =>
                                  setRiskForm({ ...riskForm, risk_classification: e.target.value })
                                }
                                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold"
                              >
                                {(meta?.dutyRiskClassifications || [
                                  'Basic Assistance',
                                  'Moderate Care',
                                  'High-Risk Clinical Care',
                                ]).map((rc) => (
                                  <option key={rc} value={rc}>
                                    {rc}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                                Clinical Review Status
                              </label>
                              <select
                                value={riskForm.clinical_review_status}
                                onChange={(e) =>
                                  setRiskForm({ ...riskForm, clinical_review_status: e.target.value })
                                }
                                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
                              >
                                <option value="Not Required">Not Required</option>
                                <option value="Pending Clinical Review">Pending Clinical Review</option>
                                <option value="Reviewed">Reviewed</option>
                                <option value="Further Assessment Needed">Further Assessment Needed</option>
                              </select>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-4 text-xs font-medium text-[#172B4D]">
                            <label className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={riskForm.require_verified_badge}
                                onChange={(e) =>
                                  setRiskForm({ ...riskForm, require_verified_badge: e.target.checked })
                                }
                              />
                              Verified Badge
                            </label>
                            <label className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={riskForm.require_police_verified}
                                onChange={(e) =>
                                  setRiskForm({ ...riskForm, require_police_verified: e.target.checked })
                                }
                              />
                              Police Verified
                            </label>
                            <label className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={riskForm.require_council_registration}
                                onChange={(e) =>
                                  setRiskForm({ ...riskForm, require_council_registration: e.target.checked })
                                }
                              />
                              Nursing Registration
                            </label>
                            <label className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={riskForm.require_skill_evidence}
                                onChange={(e) =>
                                  setRiskForm({ ...riskForm, require_skill_evidence: e.target.checked })
                                }
                              />
                              Supporting Skill Evidence
                            </label>
                            <label className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={riskForm.require_competency_assessment}
                                onChange={(e) =>
                                  setRiskForm({
                                    ...riskForm,
                                    require_competency_assessment: e.target.checked,
                                  })
                                }
                              />
                              Clinical Competency Assessment
                            </label>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                                Masked Special Instructions
                              </label>
                              <input
                                type="text"
                                value={riskForm.special_instructions}
                                onChange={(e) =>
                                  setRiskForm({ ...riskForm, special_instructions: e.target.value })
                                }
                                placeholder="Clinical precautions (never include patient PII)"
                                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                                Audit Reason / Clinical Notes *
                              </label>
                              <input
                                type="text"
                                required
                                minLength={3}
                                value={riskForm.clinical_review_notes}
                                onChange={(e) =>
                                  setRiskForm({ ...riskForm, clinical_review_notes: e.target.value })
                                }
                                placeholder="Explain why risk classification or rules were updated"
                                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingRiskDutyId(null)}
                              className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-600"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={riskBusy}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-xs font-semibold text-white hover:bg-[#0F487D]"
                            >
                              {riskBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              Save Risk Classification
                            </button>
                          </div>
                        </form>
                      )}

                      {/* INCOMING APPLICATIONS & FORMAL DUTY OFFERS */}
                      {duty.offers?.length > 0 && (
                        <div className="space-y-2 border-t border-slate-100 pt-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Nurse Applications & Formal Duty Offers ({duty.offers.length})
                          </p>
                          {duty.offers.map((o: any) => (
                            <div
                              key={o.id}
                              className="flex flex-col justify-between gap-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs sm:flex-row sm:items-center"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-[#172B4D]">{o.nurse_name}</span>
                                  <StatusBadge status={o.status} />
                                  {o.offer_status && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                                      Offer: <StatusBadge status={o.offer_status} />
                                    </span>
                                  )}
                                  {o.family_agreement_status && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                                      Family: <StatusBadge status={o.family_agreement_status} />
                                    </span>
                                  )}
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                                    {o.source === 'nurse_application' ? 'Nurse Applied' : 'Admin Offered'}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  {o.qualification || '—'} • {o.experience_years || 0} yrs • {o.nurse_city} • Badge:{' '}
                                  {o.badge_status} • Police: {o.police_status}
                                  {o.offer_viewed_at ? ` • Viewed ${new Date(o.offer_viewed_at).toLocaleString()}` : ''}
                                </p>
                                {o.offer_conditions && (
                                  <p className="text-[11px] text-[#4A5D75]">
                                    <strong>Offer Conditions:</strong> {o.offer_conditions}
                                  </p>
                                )}
                                {o.nurse_note && <p className="text-[#4A5D75]">Nurse Note: {o.nurse_note}</p>}
                                {o.admin_note && <p className="text-[#145DA0]">Admin Note: {o.admin_note}</p>}
                                {o.family_agreement_notes && (
                                  <p className="text-emerald-800">
                                    <strong>Family Agreement Note:</strong> {o.family_agreement_notes}
                                  </p>
                                )}
                              </div>
                              {renderOfferActions(o, duty.status)}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* TWO-STAGE MATCHING WORKBENCH (NO MISLEADING AI % PRECISION SCORES) */}
                      {report && (
                        <div className="space-y-3 border-t border-slate-200 pt-4">
                          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                            <div>
                              <p className="text-xs font-bold uppercase tracking-wider text-[#145DA0]">
                                Two-Stage Nurse Matching Workbench — Advisory Classification Only
                              </p>
                              <p className="text-[11px] text-[#4A5D75]">
                                {report.advisoryNotice ||
                                  'Stage A enforces hard eligibility & clinical safety gates. Stage B ranks eligible nurses using configurable factor weights. Admin holds final decision authority.'}
                              </p>
                            </div>
                            <span className="font-mono text-[11px] text-slate-500">
                              Weights: Exp {report.weights.experience}% • Skills {report.weights.skill_evidence}% • Qual{' '}
                              {report.weights.qualifications}% • Loc {report.weights.location}% • Avail{' '}
                              {report.weights.availability}% • Perf {report.weights.performance}%
                            </span>
                          </div>

                          {/* Summary Counts Bar */}
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center">
                              <p className="text-[10px] font-bold uppercase text-slate-500">Total Eligible</p>
                              <p className="font-mono text-lg font-extrabold text-[#172B4D]">
                                {report.summary.totalEligible}
                              </p>
                            </div>
                            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-center">
                              <p className="text-[10px] font-bold uppercase text-emerald-800">Strong Matches</p>
                              <p className="font-mono text-lg font-extrabold text-emerald-900">
                                {report.summary.strongMatches}
                              </p>
                            </div>
                            <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 text-center">
                              <p className="text-[10px] font-bold uppercase text-sky-800">Possible Matches</p>
                              <p className="font-mono text-lg font-extrabold text-sky-900">
                                {report.summary.possibleMatches}
                              </p>
                            </div>
                            <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-center">
                              <p className="text-[10px] font-bold uppercase text-amber-800">Clinical Review</p>
                              <p className="font-mono text-lg font-extrabold text-amber-900">
                                {report.summary.clinicalReviewRequired}
                              </p>
                            </div>
                            <div className="rounded-lg border border-red-200 bg-red-50/60 px-3 py-2 text-center">
                              <p className="text-[10px] font-bold uppercase text-red-700">Not Eligible</p>
                              <p className="font-mono text-lg font-extrabold text-red-800">
                                {report.summary.notEligible}
                              </p>
                            </div>
                          </div>

                          {/* Classification Filter Bar */}
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'All',
                              'Strong Match',
                              'Possible Match',
                              'Requires Clinical Review',
                              'Not Eligible',
                            ].map((cls) => (
                              <button
                                key={cls}
                                type="button"
                                onClick={() =>
                                  setClassFilterByDuty((prev) => ({ ...prev, [duty.id]: cls }))
                                }
                                className={`h-7 rounded-md border px-2.5 text-[11px] font-semibold ${
                                  activeFilter === cls
                                    ? 'border-[#145DA0] bg-[#145DA0] text-white'
                                    : 'border-slate-200 bg-white text-[#4A5D75] hover:bg-slate-50'
                                }`}
                              >
                                {cls}
                              </button>
                            ))}
                          </div>

                          {/* Candidate Cards */}
                          <div className="space-y-3">
                            {filteredCandidates.length === 0 ? (
                              <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                                No nurses in "{activeFilter}" bucket for this opportunity.
                              </p>
                            ) : (
                              filteredCandidates.map((c) => {
                                const cKey = `${duty.id}-${c.nurseId}`;
                                const clinicalDraft = clinicalDrafts[cKey] || {
                                  decision: 'Recommend Approval',
                                  remarks: '',
                                };
                                const requiredSkillsForCard = (c.skills || []).filter(
                                  (sk: any) => sk.requiredForDuty
                                );

                                return (
                                  <div
                                    key={c.nurseId}
                                    className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs"
                                  >
                                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                                      <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <Link
                                            href={`/admin/applications/${c.nurseId}`}
                                            className="text-sm font-bold text-[#145DA0] hover:underline"
                                          >
                                            {c.fullName}
                                          </Link>
                                          <StatusBadge status={c.classification} />
                                          {c.adminDecision?.admin_status &&
                                            c.adminDecision.admin_status !== 'None' && (
                                              <StatusBadge status={c.adminDecision.admin_status} />
                                            )}
                                          {c.adminDecision?.clinical_review_status &&
                                            c.adminDecision.clinical_review_status !== 'Not Required' && (
                                              <StatusBadge status={c.adminDecision.clinical_review_status} />
                                            )}
                                          {c.adminDecision?.override_applied && (
                                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                              Admin Override
                                            </span>
                                          )}
                                          {c.verifiedBadge && <StatusBadge status="Verified" />}
                                        </div>
                                        <p className="text-[11px] text-[#4A5D75]">
                                          {c.qualification} • {c.experienceYears} yrs exp • {c.locality || c.city} (
                                          {c.locationCompatibility}) • Verification: {c.verificationStatus} • Police:{' '}
                                          {c.policeStatus}
                                        </p>
                                      </div>

                                      {/* Admin Candidate Workbench Actions */}
                                      {isAdmin && (
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => openCandidateActionModal(duty.id, c, 'shortlist')}
                                            className="inline-flex h-7 items-center gap-1 rounded-md bg-[#1BA39C] px-2.5 text-[11px] font-semibold text-white hover:bg-[#158882]"
                                          >
                                            <UserCheck className="h-3 w-3" /> Shortlist
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => openCandidateActionModal(duty.id, c, 'request_evidence')}
                                            className="inline-flex h-7 items-center rounded-md border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                                          >
                                            Request Evidence
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              openCandidateActionModal(duty.id, c, 'refer_clinical_review')
                                            }
                                            className="inline-flex h-7 items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100"
                                          >
                                            <Stethoscope className="h-3 w-3" /> Refer Clinical
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => openCandidateActionModal(duty.id, c, 'add_remark')}
                                            className="inline-flex h-7 items-center rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                          >
                                            Remark
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => openCandidateActionModal(duty.id, c, 'exclude')}
                                            className="inline-flex h-7 items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                                          >
                                            <XCircle className="h-3 w-3" /> Exclude
                                          </button>
                                          {duty.status !== 'Assigned' && (
                                            <>
                                              <button
                                                type="button"
                                                onClick={() => openFormalOfferModal(duty, c, 'draft')}
                                                className="inline-flex h-7 items-center gap-1 rounded-md border border-[#145DA0] bg-white px-2.5 text-[11px] font-semibold text-[#145DA0] hover:bg-[#E8F4FB]"
                                              >
                                                <FileCheck2 className="h-3 w-3" /> Draft Offer
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => openFormalOfferModal(duty, c, 'send')}
                                                className="inline-flex h-7 items-center gap-1 rounded-md bg-[#145DA0] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0F487D]"
                                              >
                                                <Send className="h-3 w-3" /> Send Offer
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      )}
                                    </div>

                                    {/* Required Skill Assessments */}
                                    {requiredSkillsForCard.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5">
                                        {requiredSkillsForCard.map((sk: any) => (
                                          <span
                                            key={sk.skill_id}
                                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                              sk.assessment_status === 'Competent'
                                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                                : sk.high_risk
                                                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                                                  : 'border-slate-200 bg-white text-slate-700'
                                            }`}
                                          >
                                            {sk.label}: {sk.assessment_status}
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                    {/* Transparent Explanation Factors */}
                                    <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-2">
                                      <div>
                                        <p className="font-bold text-[#172B4D]">Matching Factors & Rationale</p>
                                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-[#4A5D75]">
                                          {(c.matchingExplanation || []).map((line: string, idx: number) => (
                                            <li key={idx}>{line}</li>
                                          ))}
                                        </ul>
                                      </div>
                                      <div className="space-y-1 text-[11px] text-[#4A5D75]">
                                        <p className="font-bold text-[#172B4D]">Advisory & Clinical Governance</p>
                                        <p>{c.advisoryNote}</p>
                                        {c.hardBlockers?.length > 0 && (
                                          <p className="font-semibold text-red-700">
                                            Stage A Blockers: {c.hardBlockers.join(' • ')}
                                          </p>
                                        )}
                                        {c.outstandingReviewRequirements?.length > 0 && (
                                          <p className="font-semibold text-amber-800">
                                            <AlertTriangle className="mr-1 inline h-3 w-3" />
                                            Pending Review: {c.outstandingReviewRequirements.join(' • ')}
                                          </p>
                                        )}
                                        {c.adminDecision?.admin_remarks && (
                                          <p className="text-[#145DA0]">
                                            <strong>Admin Remarks:</strong> {c.adminDecision.admin_remarks}
                                          </p>
                                        )}
                                        {c.adminDecision?.clinical_reviewer_remarks && (
                                          <p className="text-indigo-800">
                                            <strong>
                                              Clinical Review ({c.adminDecision.clinical_reviewer_name || 'Reviewer'}):
                                            </strong>{' '}
                                            {c.adminDecision.clinical_reviewer_remarks}
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    {/* Clinical Reviewer Evaluation Box (Both Clinical Reviewer & Admin) */}
                                    <div className="flex flex-col gap-2 rounded-lg border border-indigo-100 bg-indigo-50/40 p-2.5 sm:flex-row sm:items-center">
                                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-indigo-900">
                                        <ClipboardCheck className="h-3.5 w-3.5" /> Clinical Evaluation:
                                      </span>
                                      <select
                                        value={clinicalDraft.decision}
                                        onChange={(e) =>
                                          setClinicalDrafts((prev) => ({
                                            ...prev,
                                            [cKey]: { ...clinicalDraft, decision: e.target.value },
                                          }))
                                        }
                                        className="h-8 rounded-md border border-indigo-200 bg-white px-2 text-[11px] font-semibold text-[#172B4D]"
                                      >
                                        <option value="Recommend Approval">Recommend Approval</option>
                                        <option value="Further Assessment Needed">Further Assessment Needed</option>
                                        <option value="Pending Clinical Review">Pending Clinical Review</option>
                                        <option value="Not Cleared">Not Cleared</option>
                                      </select>
                                      <input
                                        type="text"
                                        value={clinicalDraft.remarks}
                                        onChange={(e) =>
                                          setClinicalDrafts((prev) => ({
                                            ...prev,
                                            [cKey]: { ...clinicalDraft, remarks: e.target.value },
                                          }))
                                        }
                                        placeholder="Enter mandatory clinical competency remarks..."
                                        className="h-8 flex-1 rounded-md border border-indigo-200 bg-white px-2.5 text-[11px]"
                                      />
                                      <button
                                        type="button"
                                        disabled={clinicalBusyKey === cKey}
                                        onClick={() => void handleClinicalReviewSubmit(duty.id, c)}
                                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-indigo-700 px-3 text-[11px] font-semibold text-white hover:bg-indigo-800"
                                      >
                                        {clinicalBusyKey === cKey && (
                                          <Loader2 className="h-3 w-3 animate-spin" />
                                        )}
                                        Submit Clinical Review
                                      </button>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </SurfaceCard>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* TAB 2: NURSE APPLICATIONS & FORMAL OFFERS REVIEW QUEUE (ADMIN ONLY) */}
        {isAdmin && viewTab === 'applications' && (
          <div className="space-y-4">
            <SurfaceCard className="p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="relative sm:col-span-2">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={appSearch}
                    onChange={(e) => setAppSearch(e.target.value)}
                    placeholder="Search nurse name, mobile, opportunity code, locality..."
                    className="h-10 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm"
                  />
                </div>
                <select
                  value={appStatusFilter}
                  onChange={(e) => setAppStatusFilter(e.target.value)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="All">All Application Statuses</option>
                  {(meta?.statuses?.application || [
                    'Submitted',
                    'Under Admin Review',
                    'Shortlisted',
                    'Not Selected',
                    'Withdrawn',
                    'Duty Offer Received',
                    'Accepted',
                    'Declined',
                    'Assignment Confirmed',
                  ]).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </SurfaceCard>

            {loading ? (
              <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading nurse applications...
              </div>
            ) : applications.length === 0 ? (
              <SurfaceCard className="p-10 text-center text-sm text-slate-500">
                No nurse marketplace applications match your current filter.
              </SurfaceCard>
            ) : (
              <div className="space-y-3">
                {applications.map((app) => (
                  <SurfaceCard key={app.id} className="p-4">
                    <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1BA39C]">{app.duty_code}</span>
                          <StatusBadge status={app.status} />
                          {app.offer_status && <StatusBadge status={app.offer_status} />}
                          {app.family_agreement_status && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                              Family: <StatusBadge status={app.family_agreement_status} />
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500">
                            Submitted {new Date(app.submitted_at || app.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-[#172B4D]">
                          {app.nurse_name}{' '}
                          <span className="font-normal text-slate-500">
                            ({app.qualification || '—'} • {app.experience_years || 0} yrs • {app.nurse_city})
                          </span>
                        </p>
                        <p className="text-xs text-[#4A5D75]">
                          Opportunity: <strong>{app.duty_title}</strong> ({app.duty_locality}, {app.duty_city} •{' '}
                          {app.care_mode})
                        </p>
                        <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
                          <span>Verification: {app.verification_status}</span>
                          <span>• Police: {app.police_status}</span>
                          <span>• Badge: {app.badge_status}</span>
                          {app.distance_km != null && <span>• ~{app.distance_km} km</span>}
                        </div>
                        {app.nurse_note && (
                          <p className="text-xs text-[#4A5D75]">
                            <strong>Applicant Note:</strong> {app.nurse_note}
                          </p>
                        )}
                        {app.admin_note && (
                          <p className="text-xs text-[#145DA0]">
                            <strong>Coordinator Remarks:</strong> {app.admin_note}
                          </p>
                        )}
                      </div>

                      <div className="shrink-0">{renderOfferActions(app, app.duty_status)}</div>
                    </div>
                  </SurfaceCard>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CONFIRMED ASSIGNMENTS & CARE WORKSPACE OVERSIGHT */}
        {viewTab === 'assignments' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Active', 'Upcoming', 'Confirmed', 'On Hold', 'Completed', 'Cancelled', 'Disputed'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setAssignmentStatusFilter(st)}
                  className={`h-8 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    assignmentStatusFilter === st
                      ? 'border-[#1BA39C] bg-[#1BA39C] text-white'
                      : 'border-slate-200 bg-white text-[#4A5D75] hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {assignments.filter((a) => assignmentStatusFilter === 'All' || a.status === assignmentStatusFilter).length ===
            0 ? (
              <SurfaceCard className="p-10 text-center text-sm text-slate-500">
                No confirmed assignments match "{assignmentStatusFilter}". Confirmed assignments are created automatically once Admin confirms an accepted duty offer after family agreement.
              </SurfaceCard>
            ) : (
              <div className="space-y-3">
                {assignments
                  .filter((a) => assignmentStatusFilter === 'All' || a.status === assignmentStatusFilter)
                  .map((asg) => (
                    <SurfaceCard key={asg.id} className="p-5">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#145DA0]">{asg.assignment_ref}</span>
                            <span className="font-mono text-[11px] font-semibold text-[#1BA39C]">
                              {asg.duty_code} • {asg.patient_ref_code}
                            </span>
                            <StatusBadge status={asg.status} />
                            {asg.risk_classification && <StatusBadge status={asg.risk_classification} />}
                            {asg.unusual_vitals_count > 0 && (
                              <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                                {asg.unusual_vitals_count} Flagged Vital(s)
                              </span>
                            )}
                            {asg.escalation_notes_count > 0 && (
                              <span className="rounded bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-900">
                                {asg.escalation_notes_count} Escalation / Incident(s)
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-[#172B4D]">
                            {asg.duty_title || asg.care_category} — Nurse: {asg.nurse_name}
                          </h3>
                          <p className="text-xs text-[#4A5D75]">
                            {asg.general_location}, {asg.city} • {asg.shift_timing} ({asg.start_date} to {asg.end_date}) •{' '}
                            {asg.compensation_display}
                          </p>
                          <p className="text-xs text-slate-500">
                            Pending daily care tasks: <strong className="text-[#172B4D]">{asg.pending_tasks_count || 0}</strong>
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap gap-2">
                          <Link
                            href={`/admin/assignments/${asg.id}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-3.5 text-xs font-semibold text-white hover:bg-[#0F487D]"
                          >
                            <Stethoscope className="h-3.5 w-3.5" />
                            {isAdmin ? 'Manage Assignment & Care Workspace' : 'Inspect Clinical Workspace'}
                          </Link>
                        </div>
                      </div>
                    </SurfaceCard>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Formal Duty Offer Composer Modal (Draft or Send) */}
      {offerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#172B4D]">
              {offerModal.mode === 'draft' ? 'Save Draft Duty Offer' : 'Send Formal Duty Offer'} —{' '}
              {offerModal.candidate.fullName}
            </h3>
            <p className="mt-1 text-xs text-[#4A5D75]">
              {offerModal.dutyTitle} • Classification: <strong>{offerModal.candidate.classification}</strong>.
              {offerModal.mode === 'draft'
                ? ' Draft offers remain hidden from the nurse until Admin clicks "Send Draft Offer".'
                : ' Sending immediately notifies the nurse. Accepting an offer never auto-confirms assignment until family agreement and Admin final confirmation.'}
            </p>
            <form onSubmit={(e) => void handleSubmitFormalOffer(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                  Offer Conditions & Clinical Scope (Masked — Visible to Nurse)
                </label>
                <textarea
                  rows={3}
                  required
                  value={offerModal.offerConditions}
                  onChange={(e) => setOfferModal({ ...offerModal, offerConditions: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                  Offer Expiry (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={offerModal.expiresAt}
                  onChange={(e) => setOfferModal({ ...offerModal, expiresAt: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Coordinator Note</label>
                <input
                  type="text"
                  value={offerModal.adminNote}
                  onChange={(e) => setOfferModal({ ...offerModal, adminNote: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOfferModal(null)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={offerBusy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-xs font-semibold text-white hover:bg-[#0F487D]"
                >
                  {offerBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {offerModal.mode === 'draft' ? 'Save Draft Offer' : 'Send Formal Offer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Family Agreement Modal */}
      {familyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#172B4D]">
              Record Family Agreement — {familyModal.offer.nurse_name}
            </h3>
            <p className="mt-1 text-xs text-[#4A5D75]">
              Final assignment confirmation requires both nurse offer acceptance and recorded family agreement.
            </p>
            <form onSubmit={(e) => void handleSaveFamilyAgreement(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                  Family Agreement Status
                </label>
                <select
                  value={familyModal.status}
                  onChange={(e) => setFamilyModal({ ...familyModal, status: e.target.value as any })}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold"
                >
                  <option value="Agreed">Agreed</option>
                  <option value="Pending">Pending</option>
                  <option value="Declined">Declined</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                  Family Discussion / Agreement Notes *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  value={familyModal.notes}
                  onChange={(e) => setFamilyModal({ ...familyModal, notes: e.target.value })}
                  placeholder="e.g., Family completed intro call with nurse and confirmed shift start date."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFamilyModal(null)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={familyBusy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1BA39C] px-4 text-xs font-semibold text-white hover:bg-[#158882]"
                >
                  {familyBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Family Agreement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Candidate Workbench Action Confirm Modal */}
      <ConfirmModal
        open={Boolean(candidateModal)}
        title={candidateModal?.title || ''}
        description={candidateModal?.description || ''}
        confirmLabel={candidateModal?.confirmLabel || 'Confirm'}
        tone={candidateModal?.tone || 'primary'}
        requireReason
        reasonLabel={
          candidateModal?.isOverride ? 'Mandatory Manual Override Reason' : 'Documented Coordinator Reason'
        }
        reasonPlaceholder="Enter clear rationale saved to the Admin audit log..."
        busy={candidateActionBusy}
        onClose={() => setCandidateModal(null)}
        onConfirm={handleCandidateActionConfirm}
      />

      {/* Application / Offer Lifecycle Confirm Modal */}
      <ConfirmModal
        open={Boolean(actionModal)}
        title={actionModal?.title || ''}
        description={actionModal?.description || ''}
        confirmLabel={actionModal?.confirmLabel || 'Confirm'}
        tone={actionModal?.tone || 'primary'}
        requireReason
        reasonLabel="Coordinator Audit Note"
        reasonPlaceholder="Enter a clear note shared where applicable and saved to the compliance audit log..."
        busy={actionBusy}
        onClose={() => setActionModal(null)}
        onConfirm={handleConfirmModalAction}
      />
    </WorkspaceShell>
  );
}
