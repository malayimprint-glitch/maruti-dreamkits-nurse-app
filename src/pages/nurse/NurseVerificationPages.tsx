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
  Mic,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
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
import { VoiceInputWrapper } from '@/components/VoiceInputWrapper';
import { OralCompetencyAdvisoryCard, type OralCompetencyRecord } from '@/components/OralCompetencyAdvisoryCard';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';

export function NurseDocumentsPage() {
  const { meta } = useAuth();
  const { tr } = useLanguage();
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadingFileName, setUploadingFileName] = useState<string>('');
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
      setNotice({ tone: 'error', text: err?.message || tr('Unable to load documents.', 'दस्तावेज़ लोड नहीं हो सके।') });
    } finally {
      setLoading(false);
    }
  }, [tr]);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  const handleUpload = async (docType: string, file: File) => {
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (file.type && !allowedTypes.includes(file.type)) {
      setNotice({
        tone: 'error',
        text: tr('Unsupported file format. Please upload PDF, JPG, or PNG only.', 'अमान्य फ़ाइल प्रकार। कृपया केवल PDF, JPG या PNG अपलोड करें।'),
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice({
        tone: 'error',
        text: tr('File is larger than 5 MB. Please compress or retake a clearer smaller photo.', 'फ़ाइल 5 MB से बड़ी है। कृपया छोटी या स्पष्ट फ़ोटो अपलोड करें।'),
      });
      return;
    }

    setUploadingKey(docType);
    setUploadingFileName(file.name);
    setUploadProgress(22);
    setNotice(null);

    const progressTimer = window.setInterval(() => {
      setUploadProgress((prev) => (prev < 84 ? prev + 14 : prev));
    }, 220);

    try {
      const fd = new FormData();
      fd.append('docType', docType);
      fd.append('expiryDate', expiryInputs[docType] || '');
      fd.append('file', file);
      await apiRequest('/api/documents', { method: 'POST', body: fd, isFormData: true });
      setUploadProgress(100);
      await loadDocs();
      setNotice({
        tone: 'success',
        text: tr(
          `Uploaded ${file.name} securely to private Supabase vault (Pending Review).`,
          `${file.name} निजी वॉल्ट में सुरक्षित रूप से अपलोड हो गया (समीक्षा लंबित)।`
        ),
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || tr('Upload failed.', 'अपलोड विफल रहा।') });
    } finally {
      window.clearInterval(progressTimer);
      window.setTimeout(() => {
        setUploadingKey(null);
        setUploadingFileName('');
        setUploadProgress(0);
      }, 280);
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
      setNotice({
        tone: 'success',
        text: tr('AI readability & profile cross-check complete.', 'AI पठनीयता और प्रोफ़ाइल क्रॉस-चेक पूरा हुआ।'),
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || tr('AI OCR pre-check failed.', 'AI OCR प्री-चेक विफल रहा।') });
    } finally {
      setOcrRunningId(null);
    }
  };

  const docTypes = meta?.documentTypes || [];
  const mandatoryUploaded = docTypes.filter((dt) => dt.required && docs.some((d) => d.doc_type === dt.key)).length;
  const mandatoryTotal = docTypes.filter((dt) => dt.required).length;

  const getDocumentDisplayBadge = (uploaded: any, isExpiringSoon: boolean) => {
    if (!uploaded) {
      return {
        label: tr('Not Uploaded', 'अपलोड नहीं'),
        cls: 'border-[#DCE4DC] bg-[#F8F7F1] text-[#4C5D53]',
        icon: Upload,
      };
    }
    if (uploaded.status === 'Verified' && !isExpiringSoon) {
      return {
        label: tr('Verified & Locked', 'सत्यापित और लॉक'),
        cls: 'border-[#C5DEC9] bg-[#E4F1E7] text-[#214C38]',
        icon: Lock,
      };
    }
    if (['Rejected', 'Issue Found', 'Expired'].includes(uploaded.status) || isExpiringSoon) {
      return {
        label: tr('Action Needed', 'सुधार आवश्यक'),
        cls: 'border-amber-300 bg-amber-50 text-amber-900',
        icon: AlertTriangle,
      };
    }
    return {
      label: tr('Pending Review', 'समीक्षा लंबित'),
      cls: 'border-[#D4E2D7] bg-[#F4F8F5] text-[#214C38]',
      icon: CheckCircle2,
    };
  };

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <SectionHeader
          title={tr('ID & Nursing Council Documents', 'पहचान और नर्सिंग काउंसिल दस्तावेज़')}
          subtitle={tr(
            `Accepted: PDF, JPG, PNG (Max 5 MB each) · ${mandatoryUploaded}/${mandatoryTotal} mandatory proofs uploaded.`,
            `स्वीकृत: PDF, JPG, PNG (अधिकतम 5 MB) · ${mandatoryUploaded}/${mandatoryTotal} अनिवार्य दस्तावेज़ अपलोड।`
          )}
          action={
            <Link
              href="/nurse/police-verification"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-sm font-semibold text-white hover:bg-[#193B2B] whitespace-nowrap"
            >
              {tr('Next: Police Check', 'अगला: पुलिस सत्यापन')} <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        <InlineNotice
          tone="info"
          title={tr(
            'Private Document Vault (Supabase Storage · Mumbai ap-south-1)',
            'निजी दस्तावेज़ वॉल्ट (मुंबई ap-south-1)'
          )}
        >
          {tr(
            'Uploaded identity, address, and nursing certificates are stored privately in nurse-kyc-docs, previewed only via 60-second signed URLs, and never cached offline.',
            'अपलोड किए गए पहचान, पता और नर्सिंग प्रमाणपत्र निजी स्टोरेज में सुरक्षित रहते हैं और केवल 60-सेकंड के साइन्ड लिंक से देखे जाते हैं।'
          )}
        </InlineNotice>

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#5A6C62]">
            <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" /> {tr('Loading documents...', 'दस्तावेज़ लोड हो रहे हैं...')}
          </div>
        ) : (
          <div className="space-y-4">
            {docTypes.map((dt) => {
              const uploaded = docs.find((d) => d.doc_type === dt.key);
              const isUploading = uploadingKey === dt.key;
              const isExpiringSoon = Boolean(
                uploaded?.expiry_date &&
                  (new Date(uploaded.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24) <= 60
              );

              const isLockedVerified = uploaded?.status === 'Verified' && !isExpiringSoon;
              const badgeInfo = getDocumentDisplayBadge(uploaded, isExpiringSoon);
              const BadgeIcon = badgeInfo.icon;

              return (
                <SurfaceCard
                  key={dt.key}
                  className={`p-4 sm:p-5 ${
                    ['Rejected', 'Issue Found', 'Expired'].includes(uploaded?.status || '') || isExpiringSoon
                      ? 'border-amber-300 bg-amber-50/25'
                      : ''
                  }`}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-start">
                        <h2 className="text-base font-bold text-[#29332D]">{dt.label}</h2>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${badgeInfo.cls}`}
                        >
                          <BadgeIcon className="h-3.5 w-3.5 shrink-0" />
                          {badgeInfo.label}
                        </span>
                      </div>

                      <p className="text-xs text-[#4A5A52]">
                        <span className={dt.required ? 'font-semibold text-[#214C38]' : 'font-medium text-[#5A6C62]'}>
                          {dt.required ? tr('Mandatory', 'अनिवार्य') : tr('Optional · Good to have', 'वैकल्पिक')}
                        </span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{dt.subtitle}</span>
                      </p>

                      <p className="text-[11px] font-medium text-[#5A6C62]">
                        {tr('Accepted: PDF, JPG, PNG · Max size 5 MB · Clear full-page photo', 'स्वीकृत: PDF, JPG, PNG · अधिकतम 5 MB · स्पष्ट पूरी फ़ोटो')}
                      </p>

                      {uploaded && (
                        <p className="font-mono text-xs text-[#4C5D53] tabular-nums">
                          {uploaded.original_name} · {(Number(uploaded.file_size || 0) / 1024).toFixed(0)} KB
                          {uploaded.uploaded_at ? ` · ${String(uploaded.uploaded_at).slice(0, 10)}` : ''}
                          {uploaded.expiry_date ? ` · ${tr('Valid until', 'वैधता')} ${uploaded.expiry_date}` : ''}
                        </p>
                      )}

                      {uploaded?.admin_comment && (
                        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                          <strong>{tr('Reviewer Action Note:', 'समीक्षक टिप्पणी:')}</strong> {uploaded.admin_comment}
                        </div>
                      )}

                      {isExpiringSoon && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          {tr(
                            'Expiry date is within 60 days — upload a renewed copy when available.',
                            'वैधता 60 दिनों के भीतर समाप्त हो रही है — कृपया नई प्रति अपलोड करें।'
                          )}
                        </div>
                      )}
                    </div>

                    {/* Mobile-First Touch Controls (≥ 44px hitboxes) */}
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center lg:justify-end">
                      {dt.hasExpiry && !isLockedVerified && (
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-semibold text-[#5A6C62] whitespace-nowrap">
                            {tr('Expiry:', 'समाप्ति तिथि:')}
                          </label>
                          <input
                            type="date"
                            value={expiryInputs[dt.key] || ''}
                            onChange={(e) => setExpiryInputs((prev) => ({ ...prev, [dt.key]: e.target.value }))}
                            className="h-11 rounded-xl border border-[#D4E2D7] bg-white px-3 text-xs font-medium"
                          />
                        </div>
                      )}

                      {!isLockedVerified && (
                        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                          <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-semibold text-white hover:bg-[#193B2B] active:scale-[0.98] whitespace-nowrap">
                            {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                            {isUploading
                              ? tr('Uploading...', 'अपलोड...')
                              : uploaded
                                ? tr('Replace File', 'फ़ाइल बदलें')
                                : tr('Upload File', 'फ़ाइल अपलोड')}
                            <input
                              type="file"
                              disabled={isUploading}
                              accept=".pdf,image/jpeg,image/png"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) requestUpload(dt.key, dt.label, f, uploaded);
                              }}
                            />
                          </label>

                          <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C5DEC9] bg-white px-4 text-xs font-semibold text-[#29332D] hover:bg-[#F8F7F1] active:scale-[0.98] whitespace-nowrap">
                            <Camera className="h-4 w-4 text-[#214C38]" />
                            {tr('Take Photo', 'कैमरा')}
                            <input
                              type="file"
                              disabled={isUploading}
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
                        </div>
                      )}

                      {uploaded && (
                        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(uploaded)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D4E2D7] bg-white px-3.5 text-xs font-semibold text-[#29332D] hover:bg-[#F8F7F1] cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="h-4 w-4 text-[#214C38]" /> {tr('Preview', 'देखें')}
                          </button>
                          <button
                            type="button"
                            disabled={ocrRunningId === uploaded.id}
                            onClick={() => void handleRunOcr(uploaded.id)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#214C38]/30 bg-[#E4F1E7] px-3.5 text-xs font-semibold text-[#214C38] hover:bg-[#D5E9D9] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                          >
                            {ocrRunningId === uploaded.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Sparkles className="h-4 w-4" />
                            )}
                            {tr('AI Pre-Check', 'AI जांच')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Active Upload Progress State Bar */}
                  {isUploading && (
                    <div className="mt-3.5 space-y-1.5 rounded-xl border border-[#C5DEC9] bg-[#E4F1E7]/50 p-3">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#214C38]">
                        <span className="flex items-center gap-2 truncate">
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                          {tr('Encrypting & uploading', 'सुरक्षित अपलोड हो रहा है')}: {uploadingFileName}
                        </span>
                        <span className="font-mono tabular-nums">{uploadProgress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white">
                        <div
                          className="h-full rounded-full bg-[#214C38] transition-all duration-200"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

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

const FALLBACK_ORAL_SCENARIOS = [
  {
    id: 'oral_suctioning' as const,
    title: '1. Oropharyngeal / Tracheostomy Suctioning Procedure',
    titleHi: '1. सक्शनिंग प्रक्रिया (Suctioning Procedure)',
    domain: 'Airway & Suctioning Safety',
    prompt:
      'Explain step-by-step how you perform safe airway suctioning for a homecare patient with secretions. Cover hand hygiene & sterile technique, patient positioning, catheter depth/suction pressure & duration, and when you must immediately stop and escalate.',
    promptHi:
      'होमकेयर मरीज में सक्शनिंग (Suctioning) कैसे करें, चरण-दर-चरण बोलकर बताएं। इसमें संक्रमण नियंत्रण, मरीज की पोजीशन, कैथेटर की गहराई/सक्शन प्रेशर व समय, और खतरे के संकेत शामिल करें।',
    checklist: {
      infectionControl: 'Hand hygiene, PPE & sterile single-use suction catheter',
      patientPositioning: 'Semi-Fowler’s (30–45°) or side-lying',
      tubeOrCatheterVerification: '100–120 mmHg pressure, intermittent suction max 10–15s',
      redFlagStopSigns: 'SpO2 drop, bleeding, severe bradycardia/distress',
    },
  },
  {
    id: 'oral_catheter' as const,
    title: '2. Urinary Catheter (Foley) Insertion & Home Care',
    titleHi: '2. यूरिनरी कैथेटर (Foley Catheter) लगाना और देखभाल',
    domain: 'Urinary Catheter Safety',
    prompt:
      'Describe step-by-step how you insert or care for an indwelling Foley urinary catheter at home under doctor’s orders. Cover sterile field & aseptic prep, patient positioning & privacy, balloon inflation & urine backflow verification, drainage bag placement, and red-flag stop signs.',
    promptHi:
      'डॉक्टर के आदेश पर घर में यूरिनरी (फोली) कैथेटर लगाने या उसकी देखभाल की चरण-दर-चरण प्रक्रिया बोलकर बताएं। स्टेराइल तकनीक, पोजीशन, पेशाब आने की पुष्टि के बाद बैलून फुलाना, बैग की ऊंचाई और खतरे के संकेत शामिल करें।',
    checklist: {
      infectionControl: 'Strict hand hygiene, sterile tray & closed drainage',
      patientPositioning: 'Supine / dorsal recumbent with privacy drape',
      tubeOrCatheterVerification: 'Confirm urine backflow before sterile-water balloon inflation, bag below bladder',
      redFlagStopSigns: 'Resistance/pain, bleeding, anuria, fever, dislodgement',
    },
  },
  {
    id: 'oral_ryles_tube' as const,
    title: '3. Ryles / Nasogastric (NG) Tube Feeding',
    titleHi: '3. राइल्स / एनजी ट्यूब (Ryles / NG Tube) फीडिंग',
    domain: 'Enteral Feeding & Aspiration Safety',
    prompt:
      'Walk through step-by-step how you prepare and give a Ryles (NG) tube feed to a bedridden patient at home. Cover hand hygiene & clean equipment, patient head elevation during and after feeding, tube placement & gastric residual verification, water flushing, and red-flag stop signs.',
    promptHi:
      'बिस्तर पर लेटे मरीज को राइल्स (NG) ट्यूब से फीड देने की पूरी प्रक्रिया चरण-दर-चरण बोलकर बताएं। स्वच्छता, सिर की ऊंचाई (30–45°), ट्यूब की सही जगह व गैस्ट्रिक रेसिडुअल जांच, पानी से फ्लश करना और खतरे के संकेत बताएं।',
    checklist: {
      infectionControl: 'Hand hygiene, clean gloves & clean feeding syringe',
      patientPositioning: '30–45° head elevation during & 30–60 mins after feed',
      tubeOrCatheterVerification: 'Check external mark, aspirate residual, flush 20–30 ml water pre/post',
      redFlagStopSigns: 'Coughing, choking, SpO2 drop, vomiting, displaced mark',
    },
  },
];

export function NurseScreeningPage() {
  const { meta } = useAuth();
  const { lang: language, tr } = useLanguage();
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Oral Clinical Competency Assessment state (3 practical scenarios)
  const [oralResponses, setOralResponses] = useState<Record<string, string>>({
    oral_suctioning: '',
    oral_catheter: '',
    oral_ryles_tube: '',
  });
  const [oralResult, setOralResult] = useState<OralCompetencyRecord | null>(null);
  const [oralSubmitting, setOralSubmitting] = useState(false);
  const [oralSavingDraft, setOralSavingDraft] = useState(false);
  const [oralNotice, setOralNotice] = useState<{ tone: 'success' | 'error' | 'warning'; text: string } | null>(null);

  useEffect(() => {
    apiRequest('/api/nurse/overview')
      .then((res) => {
        if (res.screening) {
          setResult(res.screening);
          setAnswers(res.screening.answers || {});
          const savedOral = res.screening.oral_competency as OralCompetencyRecord | undefined;
          if (savedOral) {
            setOralResult(savedOral);
            if (savedOral.transcripts) {
              setOralResponses({
                oral_suctioning: savedOral.transcripts.oral_suctioning || '',
                oral_catheter: savedOral.transcripts.oral_catheter || '',
                oral_ryles_tube: savedOral.transcripts.oral_ryles_tube || '',
              });
            }
          }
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

  const handleSaveOralDraft = async () => {
    setOralSavingDraft(true);
    setOralNotice(null);
    try {
      const res = await apiRequest('/api/screening/oral', {
        method: 'POST',
        body: { responses: oralResponses, language, saveOnly: true },
      });
      if (res.oral_competency) {
        setOralResult(res.oral_competency);
      }
      setOralNotice({
        tone: 'success',
        text: tr(
          'Your dictated oral clinical responses have been saved securely.',
          'आपके मौखिक क्लिनिकल उत्तर सुरक्षित रूप से सहेज लिए गए हैं।'
        ),
      });
    } catch (err: any) {
      setOralNotice({
        tone: 'error',
        text: err?.message || 'Unable to save dictated responses.',
      });
    } finally {
      setOralSavingDraft(false);
    }
  };

  const handleEvaluateOral = async () => {
    const hasText = Object.values(oralResponses).some((v) => v.trim().length >= 15);
    if (!hasText) {
      setOralNotice({
        tone: 'warning',
        text: tr(
          'Please dictate or type at least one step-by-step clinical scenario response before running AI evaluation.',
          'AI मूल्यांकन चलाने से पहले कृपया कम से कम एक क्लिनिकल परिदृश्य का चरण-दर-चरण उत्तर बोलकर या लिखकर दर्ज करें।'
        ),
      });
      return;
    }

    setOralSubmitting(true);
    setOralNotice(null);
    try {
      const res = await apiRequest('/api/screening/oral', {
        method: 'POST',
        body: { responses: oralResponses, language },
      });
      if (res.oral_competency) {
        setOralResult(res.oral_competency);
      }
      if (res.screening) {
        setResult(res.screening);
      }
      setOralNotice({
        tone: 'success',
        text: tr(
          'Gemini AI advisory evaluation complete. Stored in your clinical screening record for human Clinical Reviewer sign-off.',
          'जेमिनी AI सलाहकार मूल्यांकन पूरा हुआ। मानव क्लिनिकल समीक्षक की स्वीकृति हेतु रिकॉर्ड में सहेजा गया।'
        ),
      });
    } catch (err: any) {
      // Transcripts are persisted before the AI call; reload saved draft gracefully
      setOralNotice({
        tone: 'error',
        text: err?.message || 'Unable to complete Gemini AI oral evaluation right now.',
      });
    } finally {
      setOralSubmitting(false);
    }
  };

  const questions = meta?.screeningQuestions || [];
  const oralScenarios =
    meta?.oralCompetencyScenarios && meta.oralCompetencyScenarios.length > 0
      ? meta.oralCompetencyScenarios
      : FALLBACK_ORAL_SCENARIOS;

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title={tr('Clinical Safety & Oral Competency Screening', 'क्लिनिकल सुरक्षा और मौखिक दक्षता जांच')}
          subtitle={tr(
            'Complete the 3 practical voice-dictated clinical scenarios and 10 safety questions. Use Dictate (EN/HI) and Read Back to verify every answer before submitting.',
            '3 व्यावहारिक मौखिक क्लिनिकल परिदृश्य (बोलकर उत्तर दें) और 10 सुरक्षा प्रश्न पूरे करें। सहेजने से पहले "सुनें" बटन से अपना उत्तर जांचें।'
          )}
          action={
            <Link
              href="/nurse/review-submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 text-sm font-semibold text-white hover:bg-[#193B2B]"
            >
              {tr('Next: Review & Submit', 'आगे: समीक्षा व सबमिट')} <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        <InlineNotice tone="info" title={tr('Advisory Evaluation Policy', 'सलाहकार मूल्यांकन नीति')}>
          {tr(
            'Your written and voice-dictated clinical responses are evaluated by Gemini AI to produce a structured safety checklist breakdown for Maruti Dreamkits Clinical Reviewers. AI output is strictly advisory ("Pending Human Clinical Reviewer Sign-Off") and never auto-approves or auto-rejects any nurse.',
            'आपके लिखित और बोलकर दर्ज किए गए क्लिनिकल उत्तरों का मूल्यांकन जेमिनी AI द्वारा मानव क्लिनिकल समीक्षक की सहायता के लिए किया जाता है। अंतिम निर्णय हमेशा मानव समीक्षक द्वारा लिया जाता है।'
          )}
        </InlineNotice>

        {/* PART 1: ORAL CLINICAL COMPETENCY ASSESSMENT (3 PRACTICAL SCENARIOS) */}
        <SurfaceCard className="border-[#C5DEC9] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6EFE8] pb-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#E4F1E7] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#214C38]">
                <Mic className="h-3.5 w-3.5" />
                {tr('Oral Clinical Competency · Voice Dictation + Read-Back', 'मौखिक क्लिनिकल दक्षता · बोलकर उत्तर दें')}
              </span>
              <h2 className="mt-2 flex items-center gap-2 text-lg font-extrabold text-[#29332D]">
                <Stethoscope className="h-5 w-5 text-[#214C38]" />
                {tr('3 Practical Bedside Procedure Scenarios', '3 व्यावहारिक होमकेयर क्लिनिकल परिदृश्य')}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5A6C62]">
                {tr(
                  'Tap Dictate (EN/HI) to explain each procedure step-by-step in your own words, then tap Read Back to listen and confirm accuracy before submitting for Gemini clinical safety checklist evaluation.',
                  'प्रत्येक प्रक्रिया को अपने शब्दों में चरण-दर-चरण बताने के लिए "बोलें" पर टैप करें, फिर "सुनें" से उत्तर जांचें और जेमिनी सुरक्षा मूल्यांकन के लिए सबमिट करें।'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-[#214C38]">
              {[
                tr('Infection Control', 'संक्रमण नियंत्रण'),
                tr('Patient Positioning', 'मरीज की पोजीशन'),
                tr('Tube/Catheter Check', 'ट्यूब/कैथेटर जांच'),
                tr('Red-Flag Stop Signs', 'खतरे के संकेत'),
              ].map((pillar) => (
                <span
                  key={pillar}
                  className="rounded-lg border border-[#C5DEC9] bg-[#F8F7F1] px-2.5 py-1"
                >
                  ✓ {pillar}
                </span>
              ))}
            </div>
          </div>

          {oralNotice && <InlineNotice tone={oralNotice.tone}>{oralNotice.text}</InlineNotice>}

          <div className="space-y-4">
            {oralScenarios.map((sc) => (
              <div
                key={sc.id}
                className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1]/70 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#29332D]">
                    {language === 'hi' ? sc.titleHi : sc.title}
                  </h3>
                  <span className="rounded-md bg-white border border-[#DCE8DF] px-2 py-0.5 text-[11px] font-semibold text-[#214C38]">
                    {sc.domain}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#4A5A52]">
                  {language === 'hi' ? sc.promptHi : sc.prompt}
                </p>
                <VoiceInputWrapper
                  value={oralResponses[sc.id] || ''}
                  onChange={(val) =>
                    setOralResponses((prev) => ({
                      ...prev,
                      [sc.id]: val,
                    }))
                  }
                  align="top"
                  showLabels
                >
                  <textarea
                    rows={4}
                    value={oralResponses[sc.id] || ''}
                    onChange={(e) =>
                      setOralResponses((prev) => ({
                        ...prev,
                        [sc.id]: e.target.value,
                      }))
                    }
                    placeholder={tr(
                      'Tap Dictate to speak step-by-step (hand hygiene, positioning, verification, red-flag stop signs), or type here...',
                      'चरण-दर-चरण बोलने के लिए "बोलें" दबाएं (हाथ धोना, पोजीशन, जांच, खतरे के संकेत) या यहाँ लिखें...'
                    )}
                    className="w-full rounded-xl border border-[#DCE8DF] bg-white px-3.5 py-2.5 text-sm text-[#29332D] focus:border-[#214C38] focus:outline-none"
                  />
                </VoiceInputWrapper>
                <div className="flex items-center justify-between text-[11px] text-[#5A6C62]">
                  <span>
                    {tr(
                      'Tip: Use Read Back to listen to your transcript before evaluating.',
                      'सुझाव: सबमिट करने से पहले "सुनें" से अपना उत्तर सुनकर जांचें।'
                    )}
                  </span>
                  <span className="font-mono tabular-nums">
                    {(oralResponses[sc.id] || '').trim().length} {tr('chars', 'अक्षर')}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={oralSavingDraft || oralSubmitting}
              onClick={() => void handleSaveOralDraft()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DCE8DF] bg-white px-4 text-xs font-bold text-[#29332D] hover:bg-[#F8F7F1] disabled:opacity-60 cursor-pointer"
            >
              {oralSavingDraft ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {tr('Save Transcripts Draft', 'उत्तर ड्राफ्ट सहेजें')}
            </button>
            <button
              type="button"
              disabled={oralSubmitting || oralSavingDraft}
              onClick={() => void handleEvaluateOral()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#214C38] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
            >
              {oralSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {oralResult?.evaluated_at
                ? tr('Re-Evaluate Oral Answers with Gemini AI', 'जेमिनी AI से पुनः मूल्यांकन करें')
                : tr('Evaluate Oral Answers with Gemini AI', 'जेमिनी AI से मौखिक उत्तर मूल्यांकन करें')}
            </button>
          </div>

          {oralResult && <OralCompetencyAdvisoryCard oral={oralResult} showTranscripts={false} />}
        </SurfaceCard>

        {error && <InlineNotice tone="error">{error}</InlineNotice>}

        {result?.completed_at && (
          <SurfaceCard className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#29332D]">Safety Assessment Result Summary</h2>
                <p className="text-xs text-[#5A6C62]">
                  Assessment completed: {new Date(result.completed_at).toLocaleString()}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={result.reviewer_status || 'Pending Human Review'} />
                <StatusBadge status={result.risk_level || 'Low'} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-[#DCE8DF] bg-[#F8F7F1] p-3">
                <p className="text-xs text-[#5A6C62]">Knowledge Score</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#214C38] tabular-nums">{result.knowledge_score}%</p>
              </div>
              <div className="rounded-lg border border-[#DCE8DF] bg-[#F8F7F1] p-3">
                <p className="text-xs text-[#5A6C62]">MCQ Accuracy</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#214C38] tabular-nums">{result.mcq_score ?? result.knowledge_score}%</p>
              </div>
              <div className="rounded-lg border border-[#DCE8DF] bg-[#F8F7F1] p-3">
                <p className="text-xs text-[#5A6C62]">Safety Awareness</p>
                <p className="mt-1 text-sm font-bold text-[#29332D]">{result.safety_rating}</p>
              </div>
              <div className="rounded-lg border border-[#DCE8DF] bg-[#F8F7F1] p-3">
                <p className="text-xs text-[#5A6C62]">Communication</p>
                <p className="mt-1 text-sm font-bold text-[#29332D]">{result.communication_rating}</p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#4A5A52]">{result.admin_brief}</p>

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
              <div className="rounded-lg border border-[#C5DEC9] bg-[#E4F1E7]/50 p-3 text-xs text-[#29332D]">
                <strong>Knowledge Gaps Highlighted for Review:</strong>
                <ul className="mt-1 space-y-1 text-[#4A5A52]">
                  {result.knowledge_gaps.map((g: string, idx: number) => (
                    <li key={idx}>• {g}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-lg border border-[#DCE8DF] bg-[#F8F7F1] p-3.5 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#29332D]">Human Reviewer Evaluation</span>
                <StatusBadge status={result.reviewer_status || 'Pending Human Review'} />
              </div>
              <p className="text-[#4A5A52]">
                <strong>Reviewer Remarks:</strong>{' '}
                {result.reviewer_remarks || 'Awaiting Maruti Dreamkits Clinical Reviewer evaluation.'}
              </p>
              {result.further_action_required && (
                <p className="font-semibold text-amber-800">
                  Further Action Required: {result.further_action_required}
                </p>
              )}
              {result.reviewer_name && (
                <p className="text-[11px] text-[#5A6C62]">
                  Reviewed by {result.reviewer_name}
                  {result.reviewed_at ? ` on ${String(result.reviewed_at).slice(0, 10)}` : ''}
                </p>
              )}
            </div>
          </SurfaceCard>
        )}

        {/* PART 2: 10-QUESTION CLINICAL SAFETY & COMMUNICATION SCREENING */}
        {loading ? (
          <div className="flex h-40 items-center justify-center gap-2 text-sm text-[#5A6C62]">
            <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" /> Loading screening questions...
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {questions.map((q, index) => (
              <SurfaceCard key={q.id} className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold uppercase text-[#214C38]">
                    Question {String(index + 1).padStart(2, '0')} • {q.domain}
                  </span>
                  <span className="text-xs text-[#5A6C62]">
                    {q.type === 'mcq' ? 'Multiple Choice' : 'Situational Short Answer'}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold leading-relaxed text-[#29332D]">{q.prompt}</p>

                {q.type === 'mcq' ? (
                  <div className="mt-3 space-y-2">
                    {(q.options || []).map((opt, optIdx) => {
                      const selected = Number(answers[q.id]) === optIdx && answers[q.id] !== undefined;
                      return (
                        <label
                          key={optIdx}
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                            selected
                              ? 'border-[#214C38] bg-[#E4F1E7] text-[#29332D]'
                              : 'border-[#DCE8DF] bg-white text-[#4A5A52] hover:bg-[#F8F7F1]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={selected}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                            className="mt-0.5 h-4 w-4 accent-[#214C38]"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-3">
                    <VoiceInputWrapper
                      value={String(answers[q.id] || '')}
                      onChange={(val) => setAnswers((prev) => ({ ...prev, [q.id]: val }))}
                      align="top"
                      showLabels
                    >
                      <textarea
                        rows={3}
                        value={answers[q.id] || ''}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder="Describe your exact clinical and communication steps clearly (or tap Dictate)..."
                        className="w-full rounded-lg border border-[#DCE8DF] px-3.5 py-2.5 text-sm focus:border-[#214C38] focus:outline-none"
                      />
                    </VoiceInputWrapper>
                  </div>
                )}
              </SurfaceCard>
            ))}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#214C38] px-6 text-sm font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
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
