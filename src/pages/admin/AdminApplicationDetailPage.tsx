import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useRoute } from 'wouter';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Eye,
  Loader2,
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
import { apiRequest } from '@/lib/api';

type DetailTab = 'profile' | 'documents' | 'police' | 'ai' | 'badge' | 'duties' | 'audit';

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
  const [, params] = useRoute('/admin/applications/:userId');
  const userId = Number(params?.userId);

  const [tab, setTab] = useState<DetailTab>('profile');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<any>(null);
  const [ocrBusyId, setOcrBusyId] = useState<number | null>(null);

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
  const [policeStatus, setPoliceStatus] = useState('Pending Clearance');
  const [policeNotes, setPoliceNotes] = useState('');
  const [policeBusy, setPoliceBusy] = useState(false);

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

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await apiRequest(`/api/admin/applications/${userId}`);
      setData(res);
      if (res.police) {
        setPoliceStatus(res.police.status || 'Consent Submitted');
        setPoliceNotes(res.police.admin_internal_notes || '');
      }
      if (res.badge) {
        setAssessForm({
          assessment_status: res.badge.assessment_status === 'Slot Booked' ? 'Completed - Passed' : res.badge.assessment_status || 'Completed - Passed',
          badge_status: res.badge.badge_status === 'Verified' ? 'Verified' : 'Verified',
          score_knowledge: res.badge.score_knowledge ?? 90,
          score_practical: res.badge.score_practical ?? 90,
          score_communication: res.badge.score_communication ?? 90,
          score_safety: res.badge.score_safety ?? 92,
          assessor_name: res.badge.assessor_name || 'Senior RN Assessor',
          assessor_notes: res.badge.assessor_notes || '',
          verification_level: res.badge.verification_level || 'Standard Home Care',
          approved_services:
            res.badge.approved_services?.length > 0
              ? res.badge.approved_services
              : ['Vital Signs Monitoring', 'Elderly Home Care'],
        });
      }
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load nurse dossier.' });
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openProfileDecision = (
    nextStatus: 'Approved' | 'Correction Required' | 'Rejected' | 'Suspended',
    tone: 'success' | 'warning' | 'danger'
  ) => {
    setModal({
      open: true,
      title: `Mark Application "${nextStatus}"`,
      description: `This updates ${data.user.full_name}'s status to ${nextStatus}, notifies the nurse immediately, and records your justification in the immutable audit log.`,
      confirmLabel: `Confirm ${nextStatus}`,
      tone,
      onConfirm: async (reason) => {
        setModalBusy(true);
        try {
          await apiRequest(`/api/admin/applications/${userId}/decision`, {
            method: 'POST',
            body: { status: nextStatus, reason },
          });
          setNotice({ tone: 'success', text: `Application marked ${nextStatus}.` });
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

  const openDocDecision = (doc: any, nextStatus: 'Verified' | 'Rejected' | 'Expired') => {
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

  const handleRunOcr = async (docId: number) => {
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
        body: { status: policeStatus, admin_internal_notes: policeNotes, reason: policeNotes },
      });
      setNotice({ tone: 'success', text: `Police verification updated to ${policeStatus}.` });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not update police verification.' });
    } finally {
      setPoliceBusy(false);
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

  if (loading || !data) {
    return (
      <WorkspaceShell>
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading nurse dossier...
        </div>
      </WorkspaceShell>
    );
  }

  const { user, profile, references, documents, police, screening, badge, duties, auditLogs } = data;

  const tabs: { id: DetailTab; label: string }[] = [
    { id: 'profile', label: '1. Profile' },
    { id: 'documents', label: `2. Documents (${documents.length})` },
    { id: 'police', label: '3. Police Check' },
    { id: 'ai', label: '4. AI Advisory Report' },
    { id: 'badge', label: '5. ₹500 Badge & Assessment' },
    { id: 'duties', label: `6. Duties (${duties.length})` },
    { id: 'audit', label: `7. Audit History (${auditLogs.length})` },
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
              {badge?.badge_status === 'Verified' && <StatusBadge status="Verified" />}
            </div>
            <p className="mt-1 text-xs text-[#4A5D75]">
              {profile.qualification || 'Qualification pending'} • {profile.city || 'No city'}, {profile.state} •{' '}
              <span className="font-mono">{user.mobile}</span> • {user.email}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
        </div>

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

        {/* TAB 1: PROFILE */}
        {tab === 'profile' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SurfaceCard className="p-5 space-y-3 text-sm">
              <h2 className="text-base font-bold text-[#172B4D]">Personal & Service Area</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div><span className="text-slate-500">DOB:</span> <strong className="block text-[#172B4D]">{profile.dob || '—'}</strong></div>
                <div><span className="text-slate-500">Gender:</span> <strong className="block text-[#172B4D]">{profile.gender || '—'}</strong></div>
                <div className="col-span-2"><span className="text-slate-500">Current Address:</span> <strong className="block text-[#172B4D]">{profile.current_address || '—'}</strong></div>
                <div className="col-span-2"><span className="text-slate-500">Permanent Address:</span> <strong className="block text-[#172B4D]">{profile.permanent_address || '—'}</strong></div>
                <div><span className="text-slate-500">Locality / City:</span> <strong className="block text-[#172B4D]">{profile.locality}, {profile.city} ({profile.pincode})</strong></div>
                <div><span className="text-slate-500">Travel Radius:</span> <strong className="block font-mono text-[#172B4D]">{profile.travel_radius_km} km</strong></div>
                <div className="col-span-2"><span className="text-slate-500">Languages:</span> <strong className="block text-[#172B4D]">{(profile.languages || []).join(', ') || '—'}</strong></div>
                <div className="col-span-2"><span className="text-slate-500">Preferred Shifts:</span> <strong className="block text-[#172B4D]">{(profile.shift_preferences || []).join(', ') || '—'}</strong></div>
              </div>
            </SurfaceCard>

            <SurfaceCard className="p-5 space-y-3 text-sm">
              <h2 className="text-base font-bold text-[#172B4D]">Nursing Credentials & Skills</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div><span className="text-slate-500">Qualification:</span> <strong className="block text-[#172B4D]">{profile.qualification || '—'}</strong></div>
                <div><span className="text-slate-500">Experience:</span> <strong className="block font-mono text-[#172B4D]">{profile.experience_years} yrs</strong></div>
                <div><span className="text-slate-500">Council:</span> <strong className="block text-[#172B4D]">{profile.council_name || '—'}</strong></div>
                <div><span className="text-slate-500">Registration No:</span> <strong className="block font-mono text-[#172B4D]">{profile.registration_number || '—'}</strong></div>
                <div><span className="text-slate-500">Valid Until:</span> <strong className="block font-mono text-[#172B4D]">{profile.registration_expiry || '—'}</strong></div>
                <div><span className="text-slate-500">Last Employer:</span> <strong className="block text-[#172B4D]">{profile.current_employer || '—'}</strong></div>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-slate-500">Declared Skills:</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {(profile.skills || []).map((s: any) => (
                    <span key={s.id} className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-[#172B4D]">
                      {s.id.replace(/_/g, ' ')} ({s.level})
                    </span>
                  ))}
                </div>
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
        )}

        {/* TAB 2: DOCUMENTS */}
        {tab === 'documents' && (
          <div className="space-y-4">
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
                        {doc.original_name} • {(doc.file_size / 1024).toFixed(0)} KB
                        {doc.expiry_date ? ` • Valid until ${doc.expiry_date}` : ''}
                      </p>
                      {doc.admin_comment && (
                        <p className="mt-1.5 text-xs text-amber-800">
                          <strong>Admin Note:</strong> {doc.admin_comment}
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
                      <button
                        type="button"
                        onClick={() => openDocDecision(doc, 'Verified')}
                        className="h-8 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => openDocDecision(doc, 'Rejected')}
                        className="h-8 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => openDocDecision(doc, 'Expired')}
                        className="h-8 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Mark Expired
                      </button>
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
                      {doc.ai_ocr.mismatches?.length > 0 && (
                        <p className="mt-1.5 font-semibold text-amber-800">
                          Mismatches: {doc.ai_ocr.mismatches.join(' • ')}
                        </p>
                      )}
                    </div>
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
                <h2 className="text-base font-bold text-[#172B4D]">Police Verification & Internal Compliance Notes</h2>
              </div>
              <div className="flex items-center gap-2">
                {police?.reference_id && <span className="font-mono text-xs font-bold">{police.reference_id}</span>}
                <StatusBadge status={police?.status || 'Not Started'} />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div><span className="text-slate-500">Current Address:</span> <strong className="block text-[#172B4D]">{police?.current_address || '—'}</strong></div>
              <div><span className="text-slate-500">Permanent Address:</span> <strong className="block text-[#172B4D]">{police?.permanent_address || '—'}</strong></div>
              <div><span className="text-slate-500">Previous Address:</span> <strong className="block text-[#172B4D]">{police?.previous_address || '—'}</strong></div>
              <div><span className="text-slate-500">Police Station / Duration:</span> <strong className="block text-[#172B4D]">{police?.police_station || '—'} ({police?.residence_duration || '—'})</strong></div>
            </div>

            <form onSubmit={(e) => void handlePoliceUpdate(e)} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Update Verification Stage</label>
                <select
                  value={policeStatus}
                  onChange={(e) => setPoliceStatus(e.target.value)}
                  className="h-10 w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="Consent Submitted">Consent Submitted</option>
                  <option value="Initiated">Initiated</option>
                  <option value="Pending Clearance">Pending Clearance</option>
                  <option value="Verified">Verified</option>
                  <option value="Failed">Failed</option>
                </select>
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
          </SurfaceCard>
        )}

        {/* TAB 4: AI ADVISORY REPORT */}
        {tab === 'ai' && (
          <SurfaceCard className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">Gemini AI Clinical Screening & Risk Report</h2>
                <p className="text-xs text-[#4A5D75]">Advisory decision-support only — human Admin retains final authority.</p>
              </div>
              {screening?.risk_level && <StatusBadge status={screening.risk_level} />}
            </div>

            {!screening ? (
              <p className="text-sm text-slate-500">This nurse has not completed the 10-question clinical screening yet.</p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Combined Score</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#172B4D]">{screening.knowledge_score}%</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Objective MCQ</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#172B4D]">{screening.mcq_score}%</p>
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
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Admin Review Brief</p>
                  <p className="mt-1.5 leading-relaxed">{screening.admin_brief}</p>
                </div>

                {screening.risk_flags?.length > 0 && (
                  <InlineNotice tone="warning" title="Detected Clinical / Scope Risk Flags">
                    <ul className="space-y-1">
                      {screening.risk_flags.map((f: string, idx: number) => (
                        <li key={idx}>• {f}</li>
                      ))}
                    </ul>
                  </InlineNotice>
                )}
              </>
            )}
          </SurfaceCard>
        )}

        {/* TAB 5: ₹500 VERIFIED BADGE & DOCUMENTED ASSESSMENT */}
        {tab === 'badge' && (
          <SurfaceCard className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-[#1BA39C]" />
                <h2 className="text-base font-bold text-[#172B4D]">₹500 Verified Badge & Staff Assessment Rubric</h2>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={badge?.payment_status || 'Not Paid'} />
                <StatusBadge status={badge?.badge_status || 'Not Applied'} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3">
              <div>
                <span className="text-slate-500">Payment Receipt:</span>
                <strong className="block font-mono text-[#172B4D]">{badge?.receipt_number || 'Not paid yet'}</strong>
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

            {badge?.payment_status !== 'Paid' ? (
              <InlineNotice tone="info">
                Nurse has not completed the ₹500 Verified Badge payment yet. The Verified Badge cannot be issued until payment is recorded and in-person staff assessment is completed.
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
                          badge_status: val === 'Completed - Passed' ? 'Verified' : 'In Progress',
                        });
                      }}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="Completed - Passed">Completed - Passed</option>
                      <option value="Completed - Retest Needed">Completed - Retest Needed</option>
                      <option value="Failed">Failed</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Badge Decision</label>
                    <select
                      value={assessForm.badge_status}
                      onChange={(e) => setAssessForm({ ...assessForm, badge_status: e.target.value })}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="Verified">Issue Verified Badge (1 Year)</option>
                      <option value="In Progress">Keep In Progress</option>
                      <option value="Revoked">Revoke Badge</option>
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

                <button
                  type="submit"
                  disabled={assessBusy}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  {assessBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Staff Assessment & Badge Status
                </button>
              </form>
            )}
          </SurfaceCard>
        )}

        {/* TAB 6: DUTIES */}
        {tab === 'duties' && (
          <SurfaceCard className="p-5">
            <h2 className="text-base font-bold text-[#172B4D]">Duty Offers & Assignment History</h2>
            {duties.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No duty offers sent to this nurse yet.</p>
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
