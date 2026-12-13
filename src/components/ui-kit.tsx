import { useEffect, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, ShieldAlert, X } from 'lucide-react';
import { fetchAuthorizedBlobUrl } from '@/lib/api';

const STATUS_STYLES: Record<string, string> = {
  Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Verified: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Competent: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Reviewed - Cleared': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Recommend Approval': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Completed - Passed': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Confirmed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Assignment Confirmed': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Assigned: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Strong: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Strong Match': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Agreed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Clinically Cleared': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Basic Assistance': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Available: 'bg-teal-50 text-teal-800 border-teal-200',
  'Possible Match': 'bg-teal-50 text-teal-800 border-teal-200',
  Upcoming: 'bg-teal-50 text-teal-800 border-teal-200',
  'Daily Observation': 'bg-teal-50 text-teal-800 border-teal-200',
  'Care Update': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Shift Handover': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/60',

  Submitted: 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Under Review': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Under Admin Review': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Under Clinical Review': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Under Assessment': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Assessment Scheduled': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Assessment Booking Required': 'bg-teal-50 text-teal-800 border-teal-200',
  'Recommend Practical Assessment': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  Shortlisted: 'bg-teal-50 text-teal-800 border-teal-200',
  'Offer Received': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Duty Offer Received': 'bg-teal-50 text-teal-800 border-teal-200',
  Sent: 'bg-teal-50 text-teal-800 border-teal-200',
  Viewed: 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  Uploaded: 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  Initiated: 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Consent Submitted': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Pending Clearance': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Slot Booked': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'In Progress': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  Accepted: 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  Offered: 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  Open: 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Reviewed - Kept': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Reviewed - Hidden': 'bg-red-50 text-red-800 border-red-200',
  Dismissed: 'bg-stone-100 text-stone-600 border-stone-200',

  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Incomplete: 'bg-slate-100 text-slate-700 border-slate-200',
  'Not Started': 'bg-slate-100 text-slate-600 border-slate-200',
  'Not Available': 'bg-slate-100 text-slate-600 border-slate-200',
  'Not Required': 'bg-slate-100 text-slate-600 border-slate-200',
  'Self-Declared': 'bg-slate-100 text-slate-700 border-slate-200',
  Withdrawn: 'bg-slate-100 text-slate-700 border-slate-200',
  Cancelled: 'bg-slate-100 text-slate-700 border-slate-200',
  Hidden: 'bg-slate-200 text-slate-700 border-slate-300',

  'Correction Required': 'bg-amber-50 text-amber-800 border-amber-200',
  'On Hold': 'bg-amber-50 text-amber-800 border-amber-200',
  'Partially Completed': 'bg-amber-50 text-amber-800 border-amber-200',
  'Skipped - Exception': 'bg-amber-50 text-amber-800 border-amber-200',
  'Admin Attention': 'bg-amber-50 text-amber-800 border-amber-200',
  'Issue Found': 'bg-amber-50 text-amber-800 border-amber-200',
  'Additional Information Required': 'bg-amber-50 text-amber-800 border-amber-200',
  'Payment Pending': 'bg-amber-50 text-amber-800 border-amber-200',
  'Pending Verification': 'bg-amber-50 text-amber-800 border-amber-200',
  'Pending Human Review': 'bg-amber-50 text-amber-800 border-amber-200',
  'Pending Clinical Review': 'bg-amber-50 text-amber-800 border-amber-200',
  'Requires Clinical Review': 'bg-amber-50 text-amber-800 border-amber-200',
  'Referred to Clinical Review': 'bg-amber-50 text-amber-800 border-amber-200',
  'Further Assessment Needed': 'bg-amber-50 text-amber-800 border-amber-200',
  'Evidence Requested': 'bg-amber-50 text-amber-800 border-amber-200',
  'Clinical Changes Requested': 'bg-amber-50 text-amber-800 border-amber-200',
  'Moderate Care': 'bg-amber-50 text-amber-800 border-amber-200',
  'Reviewed - Follow-up Needed': 'bg-amber-50 text-amber-800 border-amber-200',
  'Training Recommended': 'bg-amber-50 text-amber-800 border-amber-200',
  'Recommend Further Training': 'bg-amber-50 text-amber-800 border-amber-200',
  'Clarification Requested': 'bg-amber-50 text-amber-800 border-amber-200',
  'Completed - Retest Needed': 'bg-amber-50 text-amber-800 border-amber-200',
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Medium: 'bg-amber-50 text-amber-800 border-amber-200',
  'Needs Review': 'bg-amber-50 text-amber-800 border-amber-200',

  Rejected: 'bg-red-50 text-red-800 border-red-200',
  Disputed: 'bg-red-50 text-red-800 border-red-200',
  Incident: 'bg-red-50 text-red-800 border-red-200',
  'Not Completed': 'bg-red-50 text-red-800 border-red-200',
  'Not Approved': 'bg-red-50 text-red-800 border-red-200',
  'Not Competent': 'bg-red-50 text-red-800 border-red-200',
  'Not Cleared': 'bg-red-50 text-red-800 border-red-200',
  'Not Eligible': 'bg-red-50 text-red-800 border-red-200',
  Excluded: 'bg-red-50 text-red-800 border-red-200',
  'High-Risk Clinical Care': 'bg-red-50 text-red-800 border-red-200',
  'Recommend Rejection': 'bg-red-50 text-red-800 border-red-200',
  'Not Selected': 'bg-red-50 text-red-800 border-red-200',
  Suspended: 'bg-red-50 text-red-800 border-red-200',
  Failed: 'bg-red-50 text-red-800 border-red-200',
  Expired: 'bg-red-50 text-red-800 border-red-200',
  Revoked: 'bg-red-50 text-red-800 border-red-200',
  Declined: 'bg-red-50 text-red-800 border-red-200',
  High: 'bg-red-50 text-red-800 border-red-200',
  New: 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  Contacted: 'bg-teal-50 text-teal-800 border-teal-200',
  'Demo Scheduled': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/60',
  'Demo Completed': 'bg-teal-50 text-teal-800 border-teal-200',
  'Proposal Sent': 'bg-amber-50 text-amber-800 border-amber-200',
  Converted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Not Proceeding': 'bg-stone-100 text-stone-600 border-stone-200',
  'Requirement Under Review': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/50',
  'Professional Search': 'bg-amber-50 text-amber-800 border-amber-200',
  'Coordination in Progress': 'bg-teal-50 text-teal-800 border-teal-200',
  Closed: 'bg-stone-100 text-stone-600 border-stone-200',
  Escalated: 'bg-red-50 text-red-800 border-red-200',
  'Not Uploaded': 'bg-stone-100 text-stone-600 border-stone-200',

  // Phase 7 — Availability, Rewards, Referrals & Reliability statuses
  'Available for Work': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Currently Working': 'bg-[#E4F1E7] text-[#214C38] border-[#8EAA91]/60',
  'Available from Future Date': 'bg-teal-50 text-teal-800 border-teal-200',
  'Temporarily Unavailable': 'bg-slate-100 text-slate-700 border-slate-200',
  'Pending Review': 'bg-amber-50 text-amber-800 border-amber-200',
  'Pending Profile': 'bg-slate-100 text-slate-700 border-slate-200',
  Fulfilled: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Published: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Eligible: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Ineligible: 'bg-red-50 text-red-800 border-red-200',
  'Duplicate Blocked': 'bg-red-50 text-red-800 border-red-200',
  'Under Dispute Review': 'bg-amber-50 text-amber-800 border-amber-200',
  'Resolved - Updated': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Resolved - Upheld': 'bg-teal-50 text-teal-800 border-teal-200',
  Corrected: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${style}`}
    >
      {status}
    </span>
  );
}

export function SurfaceCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-[#DCE6DE] bg-white shadow-[0_1px_3px_rgba(33,76,56,0.04)] ${className}`}>
      {children}
    </div>
  );
}

export function InlineNotice({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warning' | 'success' | 'error';
  title?: string;
  children: ReactNode;
}) {
  const styles = {
    info: 'bg-[#E4F1E7]/75 border-[#8EAA91]/60 text-[#214C38]',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    error: 'bg-red-50 border-red-200 text-red-900',
  }[tone];

  const Icon = {
    info: Info,
    warning: AlertCircle,
    success: CheckCircle2,
    error: ShieldAlert,
  }[tone];

  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className="text-xs sm:text-sm leading-relaxed opacity-95">{children}</div>
      </div>
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#29332D]">{title}</h1>
        {subtitle && <p className="mt-1 text-xs sm:text-sm text-[#4C5D53]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function ModalSheet({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  maxWidthClass = 'sm:max-w-lg',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#29332D]/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#DCE6DE] bg-white shadow-2xl sm:rounded-2xl ${maxWidthClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#DCE6DE] sm:hidden" />
        <div className="flex items-start justify-between gap-3 border-b border-[#E4F1E7] px-5 py-4">
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-[#29332D] sm:text-lg">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-[#4C5D53]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#4C5D53] hover:bg-[#E4F1E7] hover:text-[#214C38] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="border-t border-[#E4F1E7] bg-[#F8F7F1]/70 px-5 py-3.5 pb-safe">{footer}</div>
        )}
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  tone = 'primary',
  requireReason = false,
  reasonLabel = 'Reason / Audit Note',
  reasonPlaceholder = 'Enter a clear reason recorded in the compliance audit log...',
  busy = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'primary' | 'danger' | 'warning' | 'success';
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setReason('');
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const btnStyle = {
    primary: 'bg-[#214C38] hover:bg-[#1a3d2d] text-white',
    success: 'bg-emerald-700 hover:bg-emerald-800 text-white',
    warning: 'bg-amber-600 hover:bg-amber-700 text-white',
    danger: 'bg-red-600 hover:bg-red-700 text-white',
  }[tone];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#29332D]/50 p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-[#DCE6DE] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold text-[#172B4D]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[#4A5D75]">{description}</p>

        {requireReason && (
          <div className="mt-4 space-y-1.5">
            <label className="block text-sm font-semibold text-[#172B4D]">{reasonLabel} *</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
              placeholder={reasonPlaceholder}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#145DA0] focus:outline-none focus:ring-2 focus:ring-[#145DA0]/15"
            />
            {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (requireReason && reason.trim().length < 5) {
                setError('Please enter at least 5 characters explaining this decision.');
                return;
              }
              void onConfirm(reason.trim());
            }}
            className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:opacity-60 ${btnStyle}`}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function PrivateFilePreviewModal({
  doc,
  onClose,
}: {
  doc: { id?: string | number; storage_path?: string; original_name: string; mime_type: string; customUrl?: string } | null;
  onClose: () => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [mime, setMime] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!doc) return;
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError('');
    setBlobUrl(null);

    const targetUrl = doc.storage_path
      ? `storage:${doc.storage_path}`
      : doc.customUrl || `/api/documents/${doc.id}/file`;
    fetchAuthorizedBlobUrl(targetUrl)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.blobUrl);
          return;
        }
        createdUrl = res.blobUrl;
        setBlobUrl(res.blobUrl);
        setMime(res.mimeType || doc.mime_type);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load preview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [doc]);

  if (!doc) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-[#29332D]">{doc.original_name}</h3>
            <p className="text-xs text-[#4C5D53]">Private 60-Second Signed URL Preview · Supabase Storage</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
          {loading && (
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" />
              Loading secure document preview...
            </div>
          )}
          {error && <p className="text-sm font-medium text-red-600">{error}</p>}
          {!loading && !error && blobUrl && (
            mime.includes('pdf') ? (
              <iframe
                src={blobUrl}
                title={doc.original_name}
                className="h-full w-full rounded-lg border border-slate-200 bg-white"
              />
            ) : (
              <img
                src={blobUrl}
                alt={doc.original_name}
                className="max-h-full max-w-full rounded-lg border border-slate-200 object-contain shadow-sm"
              />
            )
          )}
        </div>
      </div>
    </div>
  );
}
