import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Eye,
  FileText,
  History,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import {
  ConfirmModal,
  InlineNotice,
  PrivateFilePreviewModal,
  SectionHeader,
  StatusBadge,
  SurfaceCard,
} from '@/components/ui-kit';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/auth-context';

export function NurseDocumentsPage() {
  const { meta } = useAuth();
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [ocrRunningId, setOcrRunningId] = useState<string | number | null>(null);
  const [expiryInputs, setExpiryInputs] = useState<Record<string, string>>({});
  const [previewDoc, setPreviewDoc] = useState<any>(null);
  const [pendingReplace, setPendingReplace] = useState<{
    docType: string;
    docLabel: string;
    file: File;
    existingName: string;
  } | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/documents');
      setDocs(res.documents || []);
      const expMap: Record<string, string> = {};
      for (const d of res.documents || []) {
        if (d.expiry_date) expMap[d.doc_type] = d.expiry_date;
      }
      setExpiryInputs(expMap);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load documents.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  const handleUpload = async (docType: string, file: File) => {
    setUploadingKey(docType);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append('docType', docType);
      fd.append('expiryDate', expiryInputs[docType] || '');
      fd.append('file', file);
      await apiRequest('/api/documents', { method: 'POST', body: fd, isFormData: true });
      await loadDocs();
      setNotice({ tone: 'success', text: `Uploaded ${file.name} securely to private storage.` });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Upload failed.' });
    } finally {
      setUploadingKey(null);
    }
  };

  const requestUpload = (docType: string, docLabel: string, file: File, uploaded: any) => {
    if (uploaded) {
      setPendingReplace({ docType, docLabel, file, existingName: uploaded.original_name });
      return;
    }
    void handleUpload(docType, file);
  };

  const handleRunOcr = async (docId: string | number) => {
    setOcrRunningId(docId);
    setNotice(null);
    try {
      await apiRequest(`/api/documents/${docId}/ocr`, { method: 'POST' });
      await loadDocs();
      setNotice({ tone: 'success', text: 'Gemini AI readability & profile cross-check complete.' });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'AI OCR pre-check failed.' });
    } finally {
      setOcrRunningId(null);
    }
  };

  const docTypes = meta?.documentTypes || [];

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <SectionHeader
          title="Documents & Verification"
          subtitle="Upload clear PDF, JPG, or PNG scans (max 5 MB). Run AI Pre-Check to verify legibility before Maruti Dreamkits Admin review."
          action={
            <Link
              href="/nurse/police-verification"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 text-sm font-semibold text-white hover:bg-[#193B2B]"
            >
              Next: Police Check <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        <InlineNotice tone="info" title="Private Document Vault (Supabase Storage · Mumbai ap-south-1)">
          Uploaded identity, address, and nursing certificates are stored in our private Supabase Storage bucket (<code>nurse-kyc-docs</code>), opened only via short-lived 60-second signed URLs, never cached offline, and accessed strictly by you and authorised Maruti Dreamkits verification staff.
        </InlineNotice>

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#5A6C62]">
            <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" /> Loading documents...
          </div>
        ) : (
          <div className="space-y-4">
            {docTypes.map((dt) => {
              const uploaded = docs.find((d) => d.doc_type === dt.key);
              const isUploading = uploadingKey === dt.key;
              const isExpiringSoon =
                uploaded?.expiry_date &&
                (new Date(uploaded.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24) <= 60;

              const isLockedVerified =
                uploaded?.status === 'Verified' && !isExpiringSoon;

              return (
                <SurfaceCard key={dt.key} className="p-5">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <FileText className="h-4 w-4 text-[#214C38]" />
                        <h2 className="text-base font-bold text-[#29332D]">{dt.label}</h2>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                            dt.required
                              ? 'border-[#C5DEC9] bg-[#E4F1E7] text-[#214C38]'
                              : 'border-[#DCE4DC] bg-[#F8F7F1] text-[#4A5A52]'
                          }`}
                        >
                          {dt.required ? 'Mandatory' : 'Optional • Good to have'}
                        </span>
                        <StatusBadge status={uploaded ? uploaded.status : 'Not Uploaded'} />
                      </div>
                      <p className="text-xs text-[#4A5A52]">{dt.subtitle}</p>

                      {uploaded && (
                        <p className="font-mono text-xs text-[#5A6C62]">
                          Ref: {uploaded.file_reference || `DOC-${uploaded.id}`} • {uploaded.original_name} • {(uploaded.file_size / 1024).toFixed(0)} KB
                          {uploaded.uploaded_at ? ` • Uploaded ${String(uploaded.uploaded_at).slice(0, 10)}` : ''}
                          {uploaded.expiry_date ? ` • Valid until ${uploaded.expiry_date}` : ''}
                        </p>
                      )}

                      {uploaded?.admin_comment && (
                        <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                          <strong>Admin Remarks:</strong> {uploaded.admin_comment}
                        </div>
                      )}

                      {isExpiringSoon && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Expiry date is within 60 days — please upload a renewed copy when available.
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {dt.hasExpiry && !isLockedVerified && (
                        <div className="flex items-center gap-1.5">
                          <label className="text-xs font-semibold text-[#5A6C62]">Expiry:</label>
                          <input
                            type="date"
                            value={expiryInputs[dt.key] || ''}
                            onChange={(e) => setExpiryInputs((prev) => ({ ...prev, [dt.key]: e.target.value }))}
                            className="h-9 rounded-lg border border-[#D4E2D7] px-2 text-xs"
                          />
                        </div>
                      )}

                      {isLockedVerified ? (
                        <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#C5DEC9] bg-[#E4F1E7] px-3 text-xs font-semibold text-[#214C38]">
                          <Lock className="h-3.5 w-3.5" /> Verified & Locked
                        </span>
                      ) : (
                        <>
                          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#214C38] px-3.5 text-xs font-semibold text-white hover:bg-[#193B2B]">
                            {isUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                            {uploaded ? 'Replace File' : 'Upload File'}
                            <input
                              type="file"
                              accept=".pdf,image/jpeg,image/png"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) requestUpload(dt.key, dt.label, f, uploaded);
                              }}
                            />
                          </label>

                          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4E2D7] bg-white px-3 text-xs font-semibold text-[#29332D] hover:bg-[#F8F7F1]">
                            <Camera className="h-3.5 w-3.5 text-[#214C38]" />
                            Camera
                            <input
                              type="file"
                              accept="image/jpeg,image/png"
                              capture="environment"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) requestUpload(dt.key, dt.label, f, uploaded);
                              }}
                            />
                          </label>
                        </>
                      )}

                      {uploaded && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(uploaded)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4E2D7] bg-white px-3 text-xs font-semibold text-[#29332D] hover:bg-[#F8F7F1]"
                          >
                            <Eye className="h-3.5 w-3.5" /> Preview
                          </button>
                          <button
                            type="button"
                            disabled={ocrRunningId === uploaded.id}
                            onClick={() => void handleRunOcr(uploaded.id)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#214C38]/30 bg-[#E4F1E7] px-3 text-xs font-semibold text-[#214C38] hover:bg-[#D5E9D9] disabled:opacity-60"
                          >
                            {ocrRunningId === uploaded.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            AI OCR Pre-Check
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Gemini AI OCR Advisory Output */}
                  {uploaded?.ai_ocr && (
                    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#172B4D]">
                          Gemini AI Pre-Check Summary (Advisory Extraction — Admin Approves Final Document)
                        </span>
                        <StatusBadge status={uploaded.ai_ocr.readable ? 'Verified' : 'Needs Review'} />
                      </div>
                      <p className="mt-1.5 text-[#4A5D75]">{uploaded.ai_ocr.summary}</p>
                      <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] text-slate-600 sm:grid-cols-4">
                        <span>Name: {uploaded.ai_ocr.extractedName || '—'}</span>
                        <span>DOB: {uploaded.ai_ocr.extractedDob || '—'}</span>
                        <span>Reg No: {uploaded.ai_ocr.extractedRegNo || '—'}</span>
                        <span>Expiry: {uploaded.ai_ocr.extractedExpiry || '—'}</span>
                      </div>
                      {uploaded.ai_ocr.missingFields?.length > 0 && (
                        <div className="mt-2 text-amber-800">
                          <strong>Missing / Unreadable Fields:</strong> {uploaded.ai_ocr.missingFields.join(', ')}
                        </div>
                      )}
                      {uploaded.ai_ocr.expiryIssues?.length > 0 && (
                        <ul className="mt-1.5 space-y-0.5 text-red-700">
                          {uploaded.ai_ocr.expiryIssues.map((e: string, idx: number) => (
                            <li key={idx}>• Expiry check: {e}</li>
                          ))}
                        </ul>
                      )}
                      {uploaded.ai_ocr.mismatches?.length > 0 && (
                        <ul className="mt-1.5 space-y-0.5 text-amber-800">
                          {uploaded.ai_ocr.mismatches.map((m: string, idx: number) => (
                            <li key={idx}>• Consistency check: {m}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Re-upload History */}
                  {uploaded?.reupload_history?.length > 0 && (
                    <details className="mt-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs">
                      <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-[#172B4D]">
                        <History className="h-3.5 w-3.5 text-[#145DA0]" />
                        Re-upload History ({uploaded.reupload_history.length} previous version{uploaded.reupload_history.length > 1 ? 's' : ''})
                      </summary>
                      <div className="mt-2 divide-y divide-slate-100">
                        {uploaded.reupload_history.map((v: any) => (
                          <div key={v.id} className="py-2 text-[11px] text-slate-600">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-[#172B4D]">
                                {v.file_reference || `VER-${v.id}`} • {v.original_name}
                              </span>
                              <StatusBadge status={v.previous_status || 'Uploaded'} />
                            </div>
                            <p className="mt-0.5 text-slate-500">
                              Uploaded: {String(v.uploaded_at || '').slice(0, 10) || '—'} • Replaced: {String(v.replaced_at || '').slice(0, 10) || '—'}
                              {v.previous_admin_comment ? ` • Prior Admin Note: ${v.previous_admin_comment}` : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </SurfaceCard>
              );
            })}

            {/* Optional Verified Badge Separation Callout */}
            <SurfaceCard className="border-[#C5DEC9] bg-[#E4F1E7]/50 p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <Award className="mt-0.5 h-5 w-5 shrink-0 text-[#214C38]" />
                  <div>
                    <p className="text-sm font-bold text-[#29332D]">Optional ₹500 Verified Badge Assessment</p>
                    <p className="mt-0.5 text-xs text-[#4A5A52]">
                      Document review and basic profile approval are completely free. Once approved, you may optionally apply for the in-person Verified Badge practical assessment.
                    </p>
                  </div>
                </div>
                <Link
                  href="/nurse/verified-badge"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#214C38] bg-white px-3.5 text-xs font-semibold text-[#214C38] hover:bg-[#E4F1E7]"
                >
                  Learn About Badge <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </SurfaceCard>
          </div>
        )}
      </div>

      <PrivateFilePreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />

      <ConfirmModal
        open={Boolean(pendingReplace)}
        title={`Replace ${pendingReplace?.docLabel || 'Document'}?`}
        description={
          pendingReplace
            ? `You are about to replace "${pendingReplace.existingName}" with "${pendingReplace.file.name}". The prior upload will be archived in re-upload history and this document will return to Uploaded status for Admin review.`
            : ''
        }
        confirmLabel="Yes, Replace File"
        tone="primary"
        onClose={() => setPendingReplace(null)}
        onConfirm={() => {
          if (pendingReplace) {
            const { docType, file } = pendingReplace;
            setPendingReplace(null);
            void handleUpload(docType, file);
          }
        }}
      />
    </WorkspaceShell>
  );
}

const POLICE_STAGES = ['Consent Submitted', 'In Progress', 'Verified'];

export function NursePolicePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [police, setPolice] = useState<any>({
    reference_id: '',
    consent_given: false,
    consent_date: '',
    current_address: '',
    permanent_address: '',
    previous_address: '',
    residence_duration: '',
    police_station: '',
    supporting_evidence: '',
    reviewer_remarks: '',
    status: 'Not Started',
  });

  useEffect(() => {
    apiRequest('/api/nurse/overview')
      .then((res) => {
        const pv = res.police || {};
        setPolice({
          reference_id: pv.reference_id || '',
          consent_given: Boolean(pv.consent_given),
          consent_date: pv.consent_date || '',
          current_address: pv.current_address || res.profile?.current_address || '',
          permanent_address: pv.permanent_address || res.profile?.permanent_address || '',
          previous_address: pv.previous_address || '',
          residence_duration: pv.residence_duration || '',
          police_station: pv.police_station || '',
          supporting_evidence: pv.supporting_evidence || '',
          reviewer_remarks: pv.reviewer_remarks || '',
          status: pv.status || 'Not Started',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await apiRequest('/api/police', { method: 'POST', body: police });
      setPolice({ ...res.police, consent_given: Boolean(res.police.consent_given) });
      setNotice({
        tone: 'success',
        text: `Police verification consent recorded (Reference ID: ${res.police.reference_id}).`,
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Failed to save police verification details.' });
    } finally {
      setSaving(false);
    }
  };

  const currentStageIdx = POLICE_STAGES.indexOf(police.status);
  const hasPoliceAlert = ['Issue Found', 'Additional Information Required'].includes(police.status);

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Police Background Verification"
          subtitle="Mandatory residential history and background verification consent for family safety in home care."
          action={
            <div className="flex items-center gap-2">
              {police.reference_id && (
                <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#172B4D]">
                  {police.reference_id}
                </span>
              )}
              <StatusBadge status={police.status} />
            </div>
          }
        />

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {hasPoliceAlert && (
          <InlineNotice tone="warning" title={`Police Verification Status: ${police.status}`}>
            {police.reviewer_remarks || 'Please review your residential history details or upload supporting Police Clearance proof under Documents and resubmit.'}
          </InlineNotice>
        )}

        {!hasPoliceAlert && police.reviewer_remarks && (
          <InlineNotice tone="info" title="Verification Officer Remarks">
            {police.reviewer_remarks}
          </InlineNotice>
        )}

        {/* Multi-Stage Tracker */}
        <SurfaceCard className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Verification Stage Tracker</p>
            {police.consent_date && (
              <span className="font-mono text-xs text-slate-500">
                Consent recorded: {String(police.consent_date).slice(0, 10)}
              </span>
            )}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {POLICE_STAGES.map((stage, idx) => {
              const reached = currentStageIdx >= idx && currentStageIdx !== -1;
              return (
                <div
                  key={stage}
                  className={`rounded-lg border p-3 ${
                    reached ? 'border-emerald-200 bg-emerald-50/70' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className={`h-4 w-4 ${reached ? 'text-emerald-600' : 'text-slate-300'}`} />
                    <span className="font-mono text-xs font-bold text-slate-500">0{idx + 1}</span>
                  </div>
                  <p className={`mt-1.5 text-xs font-bold ${reached ? 'text-emerald-900' : 'text-slate-500'}`}>
                    {stage}
                  </p>
                </div>
              );
            })}
          </div>
        </SurfaceCard>

        {loading ? (
          <div className="flex h-40 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading...
          </div>
        ) : (
          <SurfaceCard className="p-6">
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Current Residential Address *</label>
                  <input
                    type="text"
                    required
                    value={police.current_address}
                    onChange={(e) => setPolice({ ...police, current_address: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Permanent Residential Address *</label>
                  <input
                    type="text"
                    required
                    value={police.permanent_address}
                    onChange={(e) => setPolice({ ...police, permanent_address: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                    Previous Address (if stayed at current address under 3 years)
                  </label>
                  <input
                    type="text"
                    value={police.previous_address}
                    onChange={(e) => setPolice({ ...police, previous_address: e.target.value })}
                    placeholder="Previous locality, city, and years"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Duration at Current Address</label>
                  <input
                    type="text"
                    value={police.residence_duration}
                    onChange={(e) => setPolice({ ...police, residence_duration: e.target.value })}
                    placeholder="e.g., 3 years 6 months"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Nearest Police Station</label>
                  <input
                    type="text"
                    value={police.police_station}
                    onChange={(e) => setPolice({ ...police, police_station: e.target.value })}
                    placeholder="e.g., Shivajinagar Police Station, Pune"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                    Supporting Evidence / Existing PCC Reference (Optional)
                  </label>
                  <input
                    type="text"
                    value={police.supporting_evidence || ''}
                    onChange={(e) => setPolice({ ...police, supporting_evidence: e.target.value })}
                    placeholder="e.g., PCC Application / Receipt Number or note if uploaded under Documents"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-[#172B4D]">
                <input
                  type="checkbox"
                  checked={police.consent_given}
                  onChange={(e) => setPolice({ ...police, consent_given: e.target.checked })}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                />
                <span>
                  I hereby provide explicit consent to Maruti Dreamkits to initiate and verify my Police Clearance / background check using the residential details and identity proofs submitted in my application.
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#214C38] px-5 text-sm font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                  Save & Submit Police Consent
                </button>
                <Link
                  href="/nurse/screening"
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-[#D4E2D7] bg-white px-4 text-sm font-semibold text-[#29332D] hover:bg-[#F8F7F1]"
                >
                  Next: Clinical Screening <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </form>
          </SurfaceCard>
        )}
      </div>
    </WorkspaceShell>
  );
}

export function NurseScreeningPage() {
  const { meta } = useAuth();
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/nurse/overview')
      .then((res) => {
        if (res.screening) {
          setResult(res.screening);
          setAnswers(res.screening.answers || {});
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest('/api/screening', {
        method: 'POST',
        body: { answers },
      });
      setResult(res.screening);
    } catch (err: any) {
      setError(err?.message || 'Unable to evaluate screening.');
    } finally {
      setSubmitting(false);
    }
  };

  const questions = meta?.screeningQuestions || [];

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Clinical Safety & Communication Screening"
          subtitle="10 practical home-care questions covering infection control, medication safety, vital sign escalation, confidentiality, and family empathy."
          action={
            <Link
              href="/nurse/review-submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-sm font-semibold text-white hover:bg-[#0F487D]"
            >
              Next: Review & Submit <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        <InlineNotice tone="info" title="Advisory Evaluation Policy">
          Your responses are evaluated by our AI screening assistant to generate a readiness summary for the Maruti Dreamkits Admin reviewer. AI never auto-approves or auto-rejects any nurse application.
        </InlineNotice>

        {error && <InlineNotice tone="error">{error}</InlineNotice>}

        {result?.completed_at && (
          <SurfaceCard className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">Safety Assessment Result Summary</h2>
                <p className="text-xs text-[#4A5D75]">
                  Assessment completed: {new Date(result.completed_at).toLocaleString()}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={result.reviewer_status || 'Pending Human Review'} />
                <StatusBadge status={result.risk_level || 'Low'} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Knowledge Score</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#172B4D] tabular-nums">{result.knowledge_score}%</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">MCQ Accuracy</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#172B4D] tabular-nums">{result.mcq_score}%</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Safety Awareness</p>
                <p className="mt-1 text-sm font-bold text-[#172B4D]">{result.safety_rating}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Communication</p>
                <p className="mt-1 text-sm font-bold text-[#172B4D]">{result.communication_rating}</p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#4A5D75]">{result.admin_brief}</p>

            {result.risk_flags?.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Safety Flags Identified:</strong>
                <ul className="mt-1 space-y-1">
                  {result.risk_flags.map((f: string, idx: number) => (
                    <li key={idx}>• {f}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.knowledge_gaps?.length > 0 && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-xs text-[#172B4D]">
                <strong>Knowledge Gaps Highlighted for Review:</strong>
                <ul className="mt-1 space-y-1 text-[#4A5D75]">
                  {result.knowledge_gaps.map((g: string, idx: number) => (
                    <li key={idx}>• {g}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#172B4D]">Human Reviewer Evaluation</span>
                <StatusBadge status={result.reviewer_status || 'Pending Human Review'} />
              </div>
              <p className="text-[#4A5D75]">
                <strong>Reviewer Remarks:</strong>{' '}
                {result.reviewer_remarks || 'Awaiting Maruti Dreamkits Clinical Reviewer evaluation.'}
              </p>
              {result.further_action_required && (
                <p className="font-semibold text-amber-800">
                  Further Action Required: {result.further_action_required}
                </p>
              )}
              {result.reviewer_name && (
                <p className="text-[11px] text-slate-500">
                  Reviewed by {result.reviewer_name}
                  {result.reviewed_at ? ` on ${String(result.reviewed_at).slice(0, 10)}` : ''}
                </p>
              )}
            </div>
          </SurfaceCard>
        )}

        {loading ? (
          <div className="flex h-40 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading screening questions...
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {questions.map((q, index) => (
              <SurfaceCard key={q.id} className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold uppercase text-[#1BA39C]">
                    Question {String(index + 1).padStart(2, '0')} • {q.domain}
                  </span>
                  <span className="text-xs text-slate-400">
                    {q.type === 'mcq' ? 'Multiple Choice' : 'Situational Short Answer'}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold leading-relaxed text-[#172B4D]">{q.prompt}</p>

                {q.type === 'mcq' ? (
                  <div className="mt-3 space-y-2">
                    {(q.options || []).map((opt, optIdx) => {
                      const selected = Number(answers[q.id]) === optIdx && answers[q.id] !== undefined;
                      return (
                        <label
                          key={optIdx}
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                            selected
                              ? 'border-[#145DA0] bg-[#E8F4FB] text-[#172B4D]'
                              : 'border-slate-200 bg-white text-[#4A5D75] hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={selected}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                            className="mt-0.5 h-4 w-4 text-[#145DA0]"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Describe your exact clinical and communication steps clearly..."
                    className="mt-3 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#145DA0] focus:outline-none"
                  />
                )}
              </SurfaceCard>
            ))}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#214C38] px-6 text-sm font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {result?.completed_at ? 'Re-Submit Screening for Gemini Evaluation' : 'Submit Screening for Gemini Evaluation'}
              </button>
            </div>
          </form>
        )}
      </div>
    </WorkspaceShell>
  );
}

export function NurseReviewSubmitPage() {
  const [, setLocation] = useLocation();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmAuthentic, setConfirmAuthentic] = useState(false);
  const [confirmVerificationConsent, setConfirmVerificationConsent] = useState(false);
  const [confirmTerms, setConfirmTerms] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/nurse/overview')
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, []);

  const handleFinalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await apiRequest('/api/nurse/submit', {
        method: 'POST',
        body: { confirmAuthentic, confirmVerificationConsent, confirmTerms },
      });
      setLocation('/nurse/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !data) {
    return (
      <WorkspaceShell>
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading readiness summary...
        </div>
      </WorkspaceShell>
    );
  }

  const { profile, completion } = data;
  const checklist = [
    { label: 'Step 1: Personal Details & Address', ok: completion.step1Done, href: '/nurse/profile' },
    { label: 'Step 2: Nursing Credentials & Experience', ok: completion.step2Done, href: '/nurse/profile' },
    { label: 'Step 3: Clinical Skills & Proficiency', ok: completion.step3Done, href: '/nurse/profile' },
    { label: 'Step 4: Shift Availability & Service Area', ok: completion.step4Done, href: '/nurse/profile' },
    { label: 'Step 5: References & Safety Declarations', ok: completion.step5Done, href: '/nurse/profile' },
    {
      label: `Required Documents Uploaded (${completion.uploadedRequiredCount}/${completion.totalRequiredDocs})`,
      ok: completion.docsDone,
      href: '/nurse/documents',
    },
    { label: 'Police Verification Consent Submitted', ok: completion.policeDone, href: '/nurse/police-verification' },
    { label: '10-Question Clinical Safety Screening Completed', ok: completion.screeningDone, href: '/nurse/screening' },
  ];

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Review & Final Application Submission"
          subtitle={`Application ID: ${profile.application_id} • Confirm all requirements before sending your file to the Admin Verification Desk.`}
          action={<StatusBadge status={profile.application_status} />}
        />

        {error && <InlineNotice tone="error">{error}</InlineNotice>}

        <SurfaceCard className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#172B4D]">Submission Readiness Checklist ({completion.percent}% Complete)</h2>
            <StatusBadge status={completion.submissionStatus || profile.application_status} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Personal', ok: completion.personalDone ?? completion.step1Done },
              { label: 'Professional', ok: completion.professionalDone ?? (completion.step2Done && completion.step5Done) },
              { label: 'Skills', ok: completion.skillsDone ?? completion.step3Done },
              { label: 'Documents', ok: completion.documentsDone ?? completion.docsDone },
              { label: 'Screening', ok: completion.screeningDone },
              { label: 'Police Consent', ok: completion.policeDone },
            ].map((s) => (
              <div
                key={s.label}
                className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                  s.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                {s.ok ? '✓ ' : '• '}
                {s.label}
              </div>
            ))}
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {checklist.map((item) => (
              <div key={item.label} className="flex items-center justify-between py-3 text-sm">
                <span className="flex items-center gap-2.5 font-medium text-[#172B4D]">
                  {item.ok ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                  )}
                  {item.label}
                </span>
                {!item.ok && (
                  <Link href={item.href} className="text-xs font-semibold text-[#145DA0] hover:underline">
                    Complete now →
                  </Link>
                )}
              </div>
            ))}
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-6">
          <form onSubmit={(e) => void handleFinalSubmit(e)} className="space-y-4">
            <h2 className="text-base font-bold text-[#172B4D]">Final Authenticity & Verification Confirmations</h2>

            <label className="flex items-start gap-3 text-sm text-[#172B4D]">
              <input
                type="checkbox"
                checked={confirmAuthentic}
                onChange={(e) => setConfirmAuthentic(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#145DA0]"
              />
              <span>
                I confirm that all personal, qualification, Nursing Council registration, and document uploads are genuine, accurate, and belong solely to me.
              </span>
            </label>

            <label className="flex items-start gap-3 text-sm text-[#172B4D]">
              <input
                type="checkbox"
                checked={confirmVerificationConsent}
                onChange={(e) => setConfirmVerificationConsent(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#145DA0]"
              />
              <span>
                I authorise Maruti Dreamkits Admin to verify my documents, contact my professional references, and track my police clearance status.
              </span>
            </label>

            <label className="flex items-start gap-3 text-sm text-[#172B4D]">
              <input
                type="checkbox"
                checked={confirmTerms}
                onChange={(e) => setConfirmTerms(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#145DA0]"
              />
              <span>
                I understand that core credential fields will lock upon submission until review is complete, and that approval is decided by Maruti Dreamkits verification officers.
              </span>
            </label>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting || !completion.readyToSubmit || profile.application_status === 'Approved'}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#214C38] px-6 text-sm font-semibold text-white hover:bg-[#193B2B] disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {profile.application_status === 'Correction Required'
                  ? 'Resubmit Corrected Application'
                  : 'Submit Application for Admin Verification'}
              </button>
            </div>
          </form>
        </SurfaceCard>
      </div>
    </WorkspaceShell>
  );
}
