import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useSearch } from 'wouter';
import {
  ArrowRight,
  Award,
  BriefcaseMedical,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck2,
  IndianRupee,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Receipt,
  ShieldCheck,
  Stethoscope,
  Upload,
} from 'lucide-react';
import { PORTAL_LOGO_SRC, WorkspaceShell } from '@/components/layout/PortalShell';
import { ConfirmModal, InlineNotice, ModalSheet, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { GstPriceBreakdownStrip, Rule46TaxInvoiceCard } from '@/components/GstInvoiceCard';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';

export function NurseVerifiedBadgePage() {
  const { meta, user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Payment submission state
  const [paymentMethod, setPaymentMethod] = useState('UPI (Google Pay / PhonePe / Paytm)');
  const [transactionRef, setTransactionRef] = useState('');
  const [policyAgreed, setPolicyAgreed] = useState(false);

  // Slot scheduler state
  const [slotDate, setSlotDate] = useState('');
  const [slotTime, setSlotTime] = useState('09:30 AM – 11:00 AM');
  const [centre, setCentre] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/nurse/overview');
      setData(res);
      if (res.badge?.transaction_ref) setTransactionRef(res.badge.transaction_ref);
      if (res.badge?.slot_date) setSlotDate(res.badge.slot_date);
      if (res.badge?.slot_time) setSlotTime(res.badge.slot_time);
      if (res.badge?.assessment_centre) setCentre(res.badge.assessment_centre);
      else if (meta?.assessmentCentres?.[0]) setCentre(meta.assessmentCentres[0]);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load Verified Badge details.' });
    } finally {
      setLoading(false);
    }
  }, [meta]);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePay = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await apiRequest('/api/badge/pay', {
        method: 'POST',
        body: { paymentMethod, transactionRef, policyAgreed },
      });
      await load();
      setNotice({
        tone: 'success',
        text: 'Payment details recorded (Status: Payment Pending). Once Maruti Dreamkits Admin verifies your payment evidence, assessment slot booking will unlock.',
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Payment details could not be recorded.' });
    } finally {
      setBusy(false);
    }
  };

  const handleReceiptUpload = async (file: File) => {
    setUploadingReceipt(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append('receipt', file);
      await apiRequest('/api/badge/receipt', { method: 'POST', body: fd, isFormData: true });
      await load();
      setNotice({ tone: 'success', text: `Payment receipt (${file.name}) uploaded securely for Admin verification.` });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Receipt upload failed.' });
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleBookSlot = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await apiRequest('/api/badge/schedule', {
        method: 'POST',
        body: {
          slot_date: slotDate,
          slot_time: slotTime,
          assessment_centre: centre || meta?.assessmentCentres?.[0],
          assessment_mode: 'In-Person Centre Visit',
        },
      });
      await load();
      setNotice({ tone: 'success', text: 'In-person clinical assessment slot confirmed.' });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not schedule assessment slot.' });
    } finally {
      setBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <WorkspaceShell>
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading Verified Badge programme...
        </div>
      </WorkspaceShell>
    );
  }

  const { profile, badge } = data;
  const unlocked = profile.application_status === 'Approved';
  const feeAmount = badge?.fee_amount ?? data.platformSettings?.verified_badge_fee_inr ?? 500;
  const validityDays = badge?.validity_days ?? data.platformSettings?.verified_badge_validity_days ?? 365;
  const badgeStatus = badge?.badge_status || (unlocked ? 'Available' : 'Not Available');
  const paymentVerified = badge?.payment_verified === 1;
  const paymentPending = badgeStatus === 'Payment Pending';

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Get Verified with Maruti Dreamkits"
          subtitle={`Optional ₹${feeAmount} (Inclusive of 18% GST · SAC 998519) in-person verification & practical competency assessment (valid ${validityDays} days once awarded).`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setInvoiceModalOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#C5DEC9] bg-white px-3 text-xs font-semibold text-[#214C38] hover:bg-[#E4F1E7] cursor-pointer"
              >
                <Receipt className="h-3.5 w-3.5" />
                Rule 46 Tax Invoice
              </button>
              <StatusBadge status={badgeStatus} />
            </div>
          }
        />

        <GstPriceBreakdownStrip
          label="Verified Badge Assessment Fee"
          grossAmountInr={feeAmount}
          sacCode="998519"
          placeOfSupplyState={profile?.state || 'Delhi'}
        />

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {!unlocked ? (
          <SurfaceCard className="p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#172B4D]">
              Unlocks After Your Nurse Profile Is Approved
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#4A5D75]">
              Your current application status is <strong>{profile.application_status}</strong>. Basic onboarding and Admin approval are completely free. Once Admin approves your profile, the optional ₹{feeAmount} Verified Badge assessment opens here.
            </p>
          </SurfaceCard>
        ) : (
          <div className="space-y-6">
            {badgeStatus === 'Under Assessment' && (
              <InlineNotice tone="info" title="Practical Competency Assessment In Progress">
                Your assessment is currently being reviewed by our clinical assessor team. You will receive an instant notification once the rubric outcome is finalised.
              </InlineNotice>
            )}
            {badgeStatus === 'Not Approved' && (
              <InlineNotice tone="warning" title="Badge Not Approved — Re-Assessment Guidance">
                {badge.assessor_notes || 'Your practical assessment did not meet all pass criteria. Please review the assessor remarks below and contact Maruti Dreamkits for re-assessment guidance.'}
              </InlineNotice>
            )}
            {(badgeStatus === 'Expired' || badgeStatus === 'Suspended') && (
              <InlineNotice tone="error" title={`Verified Badge ${badgeStatus}`}>
                {badge.assessor_notes || 'Please contact Maruti Dreamkits Admin via Help & Support for renewal or reinstatement steps.'}
              </InlineNotice>
            )}

            {/* Active Verified Badge Digital Credential Card */}
            {badgeStatus === 'Verified' && (
              <SurfaceCard className="border-emerald-200 bg-gradient-to-br from-white to-emerald-50/40 p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                      <Award className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Verified by Maruti Dreamkits
                      </p>
                      <h2 className="mt-0.5 text-xl font-extrabold text-[#172B4D]">{user?.full_name}</h2>
                      <p className="mt-0.5 text-sm font-semibold text-[#4A5D75]">
                        Verification Level: {badge.verification_level}
                      </p>
                      <p className="mt-1 font-mono text-xs text-slate-500">
                        Issued: {badge.badge_issued_at?.slice(0, 10)} • Valid Until: {badge.badge_expires_at} ({validityDays}d) • Receipt: {badge.receipt_number}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <img
                      src={PORTAL_LOGO_SRC}
                      alt="Maruti Dreamkits — MD Nurse"
                      className="h-8 w-auto object-contain"
                    />
                    <StatusBadge status="Verified" />
                  </div>
                </div>

                {badge.approved_services?.length > 0 && (
                  <div className="mt-5 border-t border-emerald-200/70 pt-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Approved Home-Care Services
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {badge.approved_services.map((svc: string) => (
                        <span
                          key={svc}
                          className="rounded-md border border-emerald-200 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800"
                        >
                          {svc}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <p className="mt-4 text-xs text-slate-500">
                  Certified by Maruti Dreamkits internal verification and practical skills assessment. Note: High-risk clinical duties always require verified clinical competency in addition to badge status.
                </p>
              </SurfaceCard>
            )}

            {/* Programme Overview & 6-Step Workflow */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <SurfaceCard className="p-6 lg:col-span-5">
                <h2 className="text-base font-bold text-[#172B4D]">What the ₹{feeAmount} Assessment Includes</h2>
                <p className="mt-1 text-xs text-[#4A5D75]">
                  Optional {validityDays}-day credential assessed by a senior nurse assessor.
                </p>
                <ul className="mt-4 space-y-2.5 text-sm text-[#172B4D]">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1BA39C]" />
                    In-person check of your original ID & Nursing Credentials
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1BA39C]" />
                    Practical demonstration of vitals monitoring, sterile handwashing, and emergency escalation
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1BA39C]" />
                    Documented clinical & family communication rubric scored by Clinical Reviewers
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1BA39C]" />
                    Priority eligibility for verified home-care duties
                  </li>
                </ul>

                <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                  <strong>Clear Fee Policy:</strong> Paying ₹{feeAmount} covers verification and practical assessment — payment never automatically issues a badge. Admin verifies your payment evidence first, then you book your slot and pass the documented in-person evaluation.
                </div>
              </SurfaceCard>

              <div className="space-y-6 lg:col-span-7">
                {/* Step 1: Payment Reference & Receipt Evidence */}
                <SurfaceCard className="p-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CreditCard className="h-5 w-5 text-[#214C38]" />
                      <h3 className="text-base font-bold text-[#29332D]">
                        Step 1: ₹{feeAmount} Assessment Fee (Incl. 18% GST) & Receipt
                      </h3>
                    </div>
                    <StatusBadge
                      status={paymentVerified ? 'Verified' : paymentPending ? 'Payment Pending' : badge?.payment_status || 'Not Paid'}
                    />
                  </div>

                  {badge?.payment_rejection_reason && !paymentVerified && (
                    <div className="mt-3">
                      <InlineNotice tone="warning" title="Payment Evidence Needs Re-Submission">
                        {badge.payment_rejection_reason}
                      </InlineNotice>
                    </div>
                  )}

                  {paymentVerified ? (
                    <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
                      <p className="font-bold text-emerald-900">Payment Verified by Admin — ₹{feeAmount}.00</p>
                      <p className="mt-1 font-mono text-xs text-emerald-800">
                        Receipt: {badge.receipt_number}
                        {badge.transaction_ref ? ` • Ref: ${badge.transaction_ref}` : ''} • Method: {badge.payment_method}
                      </p>
                    </div>
                  ) : paymentPending ? (
                    <div className="mt-4 space-y-3">
                      <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-sm">
                        <p className="font-bold text-[#145DA0]">Payment Evidence Recorded — Awaiting Admin Verification</p>
                        <p className="mt-1 font-mono text-xs text-slate-600">
                          Receipt: {badge.receipt_number}
                          {badge.transaction_ref ? ` • Txn Ref: ${badge.transaction_ref}` : ''} • Mode: {badge.payment_method}
                        </p>
                        <p className="mt-1.5 text-xs text-[#4A5D75]">
                          Once Maruti Dreamkits Admin verifies your payment evidence, Step 2 (Assessment Slot Booking) unlocks automatically.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                        <span className="text-[#4A5D75]">
                          {badge.receipt_original_name
                            ? `Receipt uploaded: ${badge.receipt_original_name}`
                            : 'Optional: Upload UPI screenshot or bank receipt (PDF/JPG/PNG)'}
                        </span>
                        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#145DA0] bg-white px-3 text-xs font-semibold text-[#145DA0] hover:bg-[#E8F4FB]">
                          {uploadingReceipt ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                          {badge.receipt_original_name ? 'Replace Receipt' : 'Upload Receipt'}
                          <input
                            type="file"
                            accept=".pdf,image/jpeg,image/png"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleReceiptUpload(f);
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handlePay(e)} className="mt-4 space-y-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Payment Mode</label>
                          <select
                            value={paymentMethod}
                            onChange={(e) => setPaymentMethod(e.target.value)}
                            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                          >
                            <option value="UPI (Google Pay / PhonePe / Paytm)">UPI (Google Pay / PhonePe / Paytm)</option>
                            <option value="Bank Transfer (IMPS / NEFT)">Bank Transfer (IMPS / NEFT)</option>
                            <option value="Debit / RuPay Card">Debit / RuPay Card</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">
                            UTR / Transaction Reference *
                          </label>
                          <input
                            type="text"
                            required
                            value={transactionRef}
                            onChange={(e) => setTransactionRef(e.target.value)}
                            placeholder="e.g., UTR428910394812"
                            className="h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                        <span className="text-[#4A5D75]">
                          {badge?.receipt_original_name
                            ? `Receipt attached: ${badge.receipt_original_name}`
                            : 'Optional: Attach payment screenshot or PDF receipt'}
                        </span>
                        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#172B4D] hover:bg-slate-100">
                          {uploadingReceipt ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                          Upload Receipt
                          <input
                            type="file"
                            accept=".pdf,image/jpeg,image/png"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleReceiptUpload(f);
                            }}
                          />
                        </label>
                      </div>

                      <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#4A5D75]">
                        <input
                          type="checkbox"
                          checked={policyAgreed}
                          onChange={(e) => setPolicyAgreed(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                        />
                        <span>
                          I understand the ₹{feeAmount} fee covers physical verification and practical assessment, Admin must verify my payment evidence first, and the Verified Badge is awarded only upon passing staff evaluation.
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={busy || !policyAgreed || transactionRef.trim().length < 3}
                        className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#214C38] px-5 text-sm font-semibold text-white hover:bg-[#193B2B] disabled:opacity-50"
                      >
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                        Submit ₹{feeAmount} Payment Evidence
                      </button>
                    </form>
                  )}
                </SurfaceCard>

                {/* Step 2: Slot Scheduler (Strictly gated by Admin payment verification) */}
                <SurfaceCard className="p-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Calendar className="h-5 w-5 text-[#1BA39C]" />
                      <h3 className="text-base font-bold text-[#172B4D]">Step 2: In-Person Assessment Slot</h3>
                    </div>
                    <StatusBadge status={badge?.assessment_status || 'Not Started'} />
                  </div>

                  {!paymentVerified ? (
                    <p className="mt-3 text-sm text-slate-500">
                      {paymentPending
                        ? 'Waiting for Maruti Dreamkits Admin to verify your ₹' + feeAmount + ' payment evidence before slot booking unlocks.'
                        : `Submit your ₹${feeAmount} payment evidence in Step 1 and await Admin verification to unlock the Assessment Slot Scheduler.`}
                    </p>
                  ) : (
                    <form onSubmit={(e) => void handleBookSlot(e)} className="mt-4 space-y-4">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Preferred Date *</label>
                          <input
                            type="date"
                            required
                            value={slotDate}
                            onChange={(e) => setSlotDate(e.target.value)}
                            className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Time Slot *</label>
                          <select
                            value={slotTime}
                            onChange={(e) => setSlotTime(e.target.value)}
                            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                          >
                            {(meta?.assessmentSlots || ['09:30 AM – 11:00 AM', '11:30 AM – 01:00 PM', '02:30 PM – 04:00 PM']).map((sl) => (
                              <option key={sl} value={sl}>
                                {sl}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Maruti Dreamkits Assessment Hub *</label>
                          <select
                            value={centre}
                            onChange={(e) => setCentre(e.target.value)}
                            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                          >
                            {(meta?.assessmentCentres || ['Pune — Shivajinagar Clinical Assessment Hub']).map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-[#4A5D75]">
                        <p className="font-bold text-[#172B4D]">What to Bring:</p>
                        <p className="mt-1">
                          Original Photo ID, any Nursing Credentials you hold, and Payment Receipt ({badge.receipt_number}).
                        </p>
                      </div>

                      {badgeStatus !== 'Verified' && (
                        <button
                          type="submit"
                          disabled={busy}
                          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#214C38] px-5 text-sm font-semibold text-white hover:bg-[#193B2B] disabled:opacity-50"
                        >
                          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                          {badge.slot_date ? 'Reschedule Assessment Slot' : 'Confirm Assessment Slot'}
                        </button>
                      )}
                    </form>
                  )}

                  {/* Documented Assessment Scores if completed */}
                  {badge?.score_knowledge != null && (
                    <div className="mt-5 border-t border-slate-200 pt-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Documented Staff Assessment Rubric ({badge.assessor_name})
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[
                          { label: 'Knowledge', val: badge.score_knowledge },
                          { label: 'Practical', val: badge.score_practical },
                          { label: 'Communication', val: badge.score_communication },
                          { label: 'Safety', val: badge.score_safety },
                        ].map((s) => (
                          <div key={s.label} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                            <p className="text-[11px] text-slate-500">{s.label}</p>
                            <p className="font-mono text-lg font-bold text-[#172B4D] tabular-nums">{s.val}/100</p>
                          </div>
                        ))}
                      </div>
                      {badge.assessor_notes && (
                        <p className="mt-2.5 text-xs text-[#4A5D75]">
                          <strong>Assessor Remarks:</strong> {badge.assessor_notes}
                        </p>
                      )}
                    </div>
                  )}
                </SurfaceCard>
              </div>
            </div>
          </div>
        )}
      </div>

      <ModalSheet
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        title="Rule 46 CGST Tax Invoice — Verified Badge"
        subtitle="SAC 998519 · Inclusive of 18% GST (9% CGST + 9% SGST for Delhi, or 18% IGST outside Delhi)"
      >
        <Rule46TaxInvoiceCard
          planTitle="Maruti Dreamkits Verified Badge Assessment"
          description="In-person original credential check & practical clinical competency verification"
          sacCode="998519"
          grossAmountInr={feeAmount}
          recipientName={user?.full_name || 'Registered Nurse'}
          recipientEmail={user?.email || ''}
          defaultState={profile?.state || 'Delhi'}
          invoiceNumber={badge?.receipt_number || undefined}
          transactionRef={badge?.transaction_ref || undefined}
          paymentStatus={
            paymentVerified
              ? 'Paid & Verified'
              : paymentPending
                ? 'Payment Evidence Submitted — Verification Pending'
                : 'Tax Invoice Preview (Pre-Payment)'
          }
        />
      </ModalSheet>
    </WorkspaceShell>
  );
}

export function NurseDutiesPage() {
  const { meta, user } = useAuth();
  const { tr } = useLanguage();
  const searchString = useSearch();
  const resolveTabFromQuery = (qs: string): 'opportunities' | 'applications' | 'confirmed' => {
    const q = new URLSearchParams(qs).get('tab');
    if (q === 'applications' || q === 'confirmed' || q === 'opportunities') return q;
    return 'opportunities';
  };

  const [mainTab, setMainTab] = useState<'opportunities' | 'applications' | 'confirmed'>(() =>
    resolveTabFromQuery(searchString || (typeof window !== 'undefined' ? window.location.search : ''))
  );

  useEffect(() => {
    const q = new URLSearchParams(searchString).get('tab');
    if (q === 'applications' || q === 'confirmed' || q === 'opportunities') {
      setMainTab(q);
    } else if (!searchString) {
      setMainTab('opportunities');
    }
  }, [searchString]);

  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [eligibleForMarketplace, setEligibleForMarketplace] = useState(true);
  const [eligibilityMessage, setEligibilityMessage] = useState('');
  const [entitlement, setEntitlement] = useState<any>(null);
  const [applications, setApplications] = useState<any[]>([]);
  const [appFilter, setAppFilter] = useState<string>('All');
  const [careModeFilter, setCareModeFilter] = useState<string>('');
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(true);
  const [proInvoiceOpen, setProInvoiceOpen] = useState(false);

  // Inspect & Apply drawer/modal state
  const [selectedOpp, setSelectedOpp] = useState<any>(null);
  const [applyNote, setApplyNote] = useState('');
  const [applyBusy, setApplyBusy] = useState(false);

  // Respond / withdraw confirmation modal state
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'withdraw' | 'accept' | 'decline';
    app: any;
  } | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info' | 'warning'; text: string } | null>(null);

  const skillLabelMap = new Map<string, string>((meta?.skills || []).map((s) => [s.id, s.label]));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const oppParams = new URLSearchParams();
      if (careModeFilter) oppParams.set('careMode', careModeFilter);
      if (searchText.trim()) oppParams.set('q', searchText.trim());

      const [oppRes, appRes] = await Promise.all([
        apiRequest(`/api/nurse/opportunities${oppParams.toString() ? `?${oppParams.toString()}` : ''}`),
        apiRequest('/api/nurse/applications'),
      ]);

      setOpportunities(oppRes.opportunities || []);
      setEligibleForMarketplace(Boolean(oppRes.eligibleForMarketplace));
      setEligibilityMessage(oppRes.eligibilityMessage || '');
      setEntitlement(oppRes.entitlement || appRes.entitlement || null);
      setApplications(appRes.applications || appRes.offers || []);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load care opportunities and applications.' });
    } finally {
      setLoading(false);
    }
  }, [careModeFilter, searchText]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(t);
  }, [load]);

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOpp) return;
    setApplyBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest(`/api/nurse/opportunities/${selectedOpp.id}/apply`, {
        method: 'POST',
        body: { note: applyNote.trim() },
      });
      setSelectedOpp(null);
      setApplyNote('');
      setNotice({
        tone: 'success',
        text: res.message || 'Application submitted to Maruti Dreamkits Admin.',
      });
      setMainTab('applications');
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to submit application.' });
    } finally {
      setApplyBusy(false);
    }
  };

  const handleWithdraw = async (applicationId: string | number) => {
    setBusyId(applicationId);
    setNotice(null);
    try {
      await apiRequest(`/api/nurse/applications/${applicationId}/withdraw`, {
        method: 'POST',
        body: { note: notes[String(applicationId)] || '' },
      });
      setNotice({
        tone: 'info',
        text: 'Application withdrawn. Please note that withdrawn applications continue to count toward your monthly allowance.',
      });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to withdraw application.' });
    } finally {
      setBusyId(null);
    }
  };

  const [expandedConditions, setExpandedConditions] = useState<Record<string, boolean>>({});

  const handleMarkViewed = async (offerId: string | number, currentOfferStatus?: string) => {
    const key = String(offerId);
    setExpandedConditions((prev) => ({ ...prev, [key]: !prev[key] }));
    if (currentOfferStatus === 'Sent') {
      try {
        await apiRequest(`/api/duties/offers/${offerId}/view`, { method: 'POST' });
        await load();
      } catch {
        // Non-blocking UI toggle
      }
    }
  };

  const handleRespond = async (offerId: string | number, action: 'accept' | 'decline' | 'clarify') => {
    setBusyId(offerId);
    setNotice(null);
    try {
      await apiRequest(`/api/duties/offers/${offerId}/respond`, {
        method: 'POST',
        body: { action, note: notes[String(offerId)] || '' },
      });
      await load();
      setNotice({
        tone: 'success',
        text:
          action === 'accept'
            ? 'Duty offer accepted! Accepting an offer does not auto-confirm assignment — Maruti Dreamkits Admin will confirm once family agreement is finalized.'
            : 'Your response has been shared with the Maruti Dreamkits Care Coordinator.',
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to submit response.' });
    } finally {
      setBusyId(null);
    }
  };

  const APPLICATION_FILTER_TABS = [
    'All',
    'Submitted',
    'Under Review',
    'Shortlisted',
    'Not Selected',
    'Offers Received',
    'Confirmed',
  ] as const;

  const filteredApplications = applications.filter((item) => {
    if (appFilter === 'All') return true;
    if (appFilter === 'Under Review') return item.status === 'Under Admin Review' || item.status === 'Under Review';
    if (appFilter === 'Offers Received') return item.status === 'Duty Offer Received' || item.status === 'Offer Received';
    if (appFilter === 'Confirmed') return item.status === 'Assignment Confirmed' || item.status === 'Confirmed';
    return item.status === appFilter;
  });

  const confirmedDuties = applications.filter((a) =>
    ['Assignment Confirmed', 'Confirmed'].includes(a.status)
  );

  const offerPendingCount = applications.filter((a) =>
    ['Duty Offer Received', 'Offer Received'].includes(a.status)
  ).length;

  const quotaUnlimited = entitlement && entitlement.monthlyLimit < 0;
  const quotaPct =
    entitlement && entitlement.monthlyLimit > 0
      ? Math.min(100, Math.round((entitlement.remainingThisMonth / entitlement.monthlyLimit) * 100))
      : 100;

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <SectionHeader
          title={tr('Shift Opportunities & Applications', 'शिफ्ट अवसर और मेरे आवेदन')}
          subtitle={tr(
            'Browse verified home-care shifts near your locality. Family contact stays masked until Admin confirms assignment.',
            'अपने क्षेत्र के पास सत्यापित होम-केयर शिफ्ट देखें। एडमिन पुष्टि तक परिवार का संपर्क गोपनीय रहता है।'
          )}
        />

        {/* Monthly Quota Counter & Nurse Pro Rule 46 GST Banner */}
        {entitlement && (
          <SurfaceCard className="border-[#C5DEC9] bg-[#E4F1E7]/55 p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-md border border-[#214C38]/25 bg-white px-2.5 py-0.5 text-xs font-bold text-[#214C38]">
                    {entitlement.planName}
                  </span>
                  <span className="text-xs text-[#4A5A52]">
                    {tr('Monthly Application Quota', 'मासिक आवेदन कोटा')} ·{' '}
                    {tr(`Resets ${entitlement.resetsOnLabel}`, `${entitlement.resetsOnLabel} को रीसेट`)}
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-lg font-extrabold text-[#214C38] tabular-nums">
                    {quotaUnlimited
                      ? tr(`${entitlement.usedThisMonth} applied`, `${entitlement.usedThisMonth} आवेदन किए`)
                      : tr(
                          `${entitlement.remainingThisMonth} / ${entitlement.monthlyLimit} remaining`,
                          `${entitlement.remainingThisMonth} / ${entitlement.monthlyLimit} शेष`
                        )}
                  </span>
                  <span className="text-xs font-medium text-[#4A5A52]">
                    {quotaUnlimited
                      ? tr('Unlimited monthly shift applications', 'असीमित मासिक शिफ्ट आवेदन')
                      : tr('applications left this month (IST)', 'इस माह के शेष आवेदन (IST)')}
                  </span>
                </div>
                {!quotaUnlimited && (
                  <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/80">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        entitlement.remainingThisMonth === 0 ? 'bg-amber-600' : 'bg-[#214C38]'
                      }`}
                      style={{ width: `${quotaPct}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setProInvoiceOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#214C38]/30 bg-white px-3.5 text-xs font-bold text-[#214C38] transition-colors hover:bg-[#E4F1E7] cursor-pointer"
                >
                  <Receipt className="h-4 w-4 shrink-0" />
                  {tr('Nurse Pro ₹299/mo (Incl. 18% GST)', 'नर्स प्रो ₹299/माह (18% GST सहित)')}
                </button>
                {!entitlement.canApply && (
                  <span className="inline-flex min-h-[44px] items-center rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900">
                    {tr('Monthly Limit Reached', 'मासिक सीमा पूर्ण')}
                  </span>
                )}
              </div>
            </div>
          </SurfaceCard>
        )}

        <ModalSheet
          open={proInvoiceOpen}
          onClose={() => setProInvoiceOpen(false)}
          title="Nurse Pro Plan — ₹299/month (Inclusive of 18% GST)"
          subtitle="SAC 998314 · Unlimited monthly applications, priority alerts, and Rule 46 CGST Tax Invoice"
        >
          <div className="space-y-4">
            <GstPriceBreakdownStrip
              label="Nurse Pro Plan (Monthly)"
              grossAmountInr={299}
              sacCode="998314"
              placeOfSupplyState="Delhi"
            />
            <Rule46TaxInvoiceCard
              planTitle="Nurse Pro Plan (Monthly Subscription)"
              description="Unlimited monthly duty applications & priority opportunity alerts (IT / Portal Platform Services)"
              sacCode="998314"
              grossAmountInr={299}
              recipientName={user?.full_name || 'Registered Nurse'}
              recipientEmail={user?.email || ''}
              defaultState="Delhi"
              paymentStatus={
                entitlement?.planCode === 'pro' ? 'Active Subscription' : 'Tax Invoice Preview (Pre-Activation)'
              }
            />
          </div>
        </ModalSheet>

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {/* Primary Workspace Tabs */}
        <div className="flex gap-2 overflow-x-auto border-b border-[#DCE8DF] pb-3">
          {[
            {
              id: 'opportunities',
              label: tr(`Shift Opportunities (${opportunities.length})`, `शिफ्ट अवसर (${opportunities.length})`),
            },
            {
              id: 'applications',
              label: `${tr('My Applications', 'मेरे आवेदन')} (${applications.length})${
                offerPendingCount > 0 ? ` · ${offerPendingCount} ${tr('Offer', 'ऑफ़र')}` : ''
              }`,
            },
            {
              id: 'confirmed',
              label: tr(`Confirmed Duties (${confirmedDuties.length})`, `पुष्ट ड्यूटी (${confirmedDuties.length})`),
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMainTab(t.id as any)}
              className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border px-4 text-xs font-bold transition-colors cursor-pointer ${
                mainTab === t.id
                  ? 'border-[#214C38] bg-[#214C38] text-white'
                  : 'border-[#DCE8DF] bg-white text-[#4A5A52] hover:bg-[#F8F7F1]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: CARE OPPORTUNITIES */}
        {mainTab === 'opportunities' && (
          <div className="space-y-4">
            {!eligibleForMarketplace ? (
              <InlineNotice
                tone="warning"
                title={tr('Profile Approval Required to Apply', 'आवेदन के लिए प्रोफ़ाइल अनुमोदन आवश्यक')}
              >
                {eligibilityMessage ||
                  tr(
                    'Only nurses with an Approved profile can browse and apply for verified home-care shifts.',
                    'केवल स्वीकृत प्रोफ़ाइल वाली नर्सें ही सत्यापित होम-केयर शिफ्ट देख और आवेदन कर सकती हैं।'
                  )}
              </InlineNotice>
            ) : (
              <>
                {/* Search & Shift Type Filter */}
                <SurfaceCard className="p-3.5 sm:p-4">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <input
                      type="text"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder={tr(
                        'Search locality, city, care category, or shift code...',
                        'क्षेत्र, शहर, देखभाल श्रेणी या कोड से खोजें...'
                      )}
                      className="h-11 rounded-xl border border-[#DCE8DF] bg-[#F8F7F1]/50 px-3.5 text-sm text-[#29332D] focus:border-[#214C38] focus:bg-white focus:outline-none sm:col-span-2"
                    />
                    <select
                      value={careModeFilter}
                      onChange={(e) => setCareModeFilter(e.target.value)}
                      className="h-11 rounded-xl border border-[#DCE8DF] bg-white px-3.5 text-sm font-medium text-[#29332D] focus:border-[#214C38] focus:outline-none"
                    >
                      <option value="">{tr('All Shift Types', 'सभी शिफ्ट प्रकार')}</option>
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
                </SurfaceCard>

                {loading ? (
                  <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#5A6C62]">
                    <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" />{' '}
                    {tr('Loading verified shift opportunities...', 'सत्यापित शिफ्ट अवसर लोड हो रहे हैं...')}
                  </div>
                ) : opportunities.length === 0 ? (
                  <SurfaceCard className="p-10 text-center">
                    <BriefcaseMedical className="mx-auto h-8 w-8 text-[#8EAA91]" />
                    <p className="mt-3 text-sm font-bold text-[#29332D]">
                      {tr('No matching shifts open right now', 'अभी कोई मेल खाती शिफ्ट उपलब्ध नहीं है')}
                    </p>
                    <p className="mt-1 text-xs text-[#5A6C62]">
                      {tr(
                        'Only shifts matching your approved profile, clinical skills, and locality appear here.',
                        'यहाँ केवल आपकी स्वीकृत प्रोफ़ाइल, कौशल और क्षेत्र के अनुकूल शिफ्ट दिखाई देती हैं।'
                      )}
                    </p>
                  </SurfaceCard>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {opportunities.map((opp) => (
                      <SurfaceCard
                        key={opp.id}
                        className="overflow-hidden border-[#DCE8DF] p-4 sm:p-5 transition-colors hover:border-[#8EAA91]"
                      >
                        {/* Top Header: Title + Code + Status */}
                        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-[#214C38]">{opp.duty_code}</span>
                              <span className="text-[#8EAA91]">·</span>
                              <span className="font-medium text-[#5A6C62]">
                                {tr('Starts', 'प्रारंभ')} {opp.start_date} ({opp.duration_days} {tr('days', 'दिन')})
                              </span>
                              {opp.require_verified_badge && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-[#E4F1E7] px-2 py-0.5 text-[11px] font-semibold text-[#214C38]">
                                  <ShieldCheck className="h-3 w-3" /> {tr('Verified Badge', 'वेरिफाइड बैज')}
                                </span>
                              )}
                            </div>
                            <h3 className="text-base font-bold text-[#29332D] sm:text-lg">{opp.title}</h3>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                            {opp.risk_classification && <StatusBadge status={opp.risk_classification} />}
                            {opp.application_status ? (
                              <StatusBadge status={opp.application_status} />
                            ) : (
                              <StatusBadge status={opp.status} />
                            )}
                          </div>
                        </div>

                        {/* 4-Fact Scannable Shift Grid: Shift Type, Locality & Distance, Patient Care Category, Net Shift Pay */}
                        <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                          <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
                            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#5A6C62]">
                              <Clock className="h-3.5 w-3.5 text-[#214C38]" />
                              {tr('Shift Type', 'शिफ्ट प्रकार')}
                            </p>
                            <p className="mt-1 text-sm font-bold text-[#29332D]">{opp.care_mode || '12-Hour Duty'}</p>
                            <p className="mt-0.5 text-xs text-[#5A6C62]">
                              {opp.shift_type}
                              {opp.duty_frequency ? ` · ${opp.duty_frequency}` : ''}
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
                            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#5A6C62]">
                              <MapPin className="h-3.5 w-3.5 text-[#214C38]" />
                              {tr('Locality & Distance', 'क्षेत्र व दूरी')}
                            </p>
                            <p className="mt-1 text-sm font-bold text-[#29332D] truncate">
                              {opp.locality}, {opp.city}
                            </p>
                            <p className="mt-0.5 font-mono text-xs font-semibold text-[#214C38] tabular-nums">
                              {opp.approx_distance_km != null
                                ? tr(`~${opp.approx_distance_km} km away`, `~${opp.approx_distance_km} किमी दूर`)
                                : tr('Service area match', 'सेवा क्षेत्र के भीतर')}
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
                            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#5A6C62]">
                              <Stethoscope className="h-3.5 w-3.5 text-[#214C38]" />
                              {tr('Patient Care Category', 'मरीज़ देखभाल श्रेणी')}
                            </p>
                            <p className="mt-1 text-sm font-bold text-[#29332D]">{opp.care_type || 'General Home Care'}</p>
                            <p className="mt-0.5 text-xs text-[#5A6C62]">
                              {opp.required_skills?.length
                                ? opp.required_skills
                                    .slice(0, 2)
                                    .map((sk: string) => skillLabelMap.get(sk) || sk)
                                    .join(' · ')
                                : tr('Standard nursing care', 'सामान्य नर्सिंग देखभाल')}
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#C5DEC9] bg-[#E4F1E7]/65 p-3">
                            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#214C38]">
                              <IndianRupee className="h-3.5 w-3.5 text-[#214C38]" />
                              {tr('Net Shift Pay', 'शुद्ध शिफ्ट वेतन')}
                            </p>
                            <p className="mt-1 font-mono text-base font-extrabold text-[#214C38] tabular-nums">
                              {opp.compensation_display}
                            </p>
                            <p className="mt-0.5 text-xs text-[#3A5A48]">
                              {tr('Direct verified payout', 'सत्यापित भुगतान')}
                            </p>
                          </div>
                        </div>

                        {opp.care_notes && (
                          <p className="mt-3 text-xs leading-relaxed text-[#4A5A52]">{opp.care_notes}</p>
                        )}

                        {/* Footer Privacy Assurance + Single Clear Apply Now CTA */}
                        <div className="mt-4 flex flex-col justify-between gap-3 border-t border-[#E6EFE8] pt-3.5 sm:flex-row sm:items-center">
                          <div className="flex items-center gap-2 text-xs text-[#5A6C62]">
                            <Lock className="h-3.5 w-3.5 shrink-0 text-[#214C38]" />
                            <span>
                              {tr(
                                'Family name & phone stay masked until Admin confirms duty',
                                'एडमिन पुष्टि तक परिवार का नाम व फ़ोन गोपनीय रहता है'
                              )}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                            {entitlement && !quotaUnlimited && !opp.already_applied && (
                              <span className="font-mono text-xs font-semibold text-[#4A5A52] tabular-nums">
                                {tr(
                                  `${entitlement.remainingThisMonth} quota left`,
                                  `${entitlement.remainingThisMonth} कोटा शेष`
                                )}
                              </span>
                            )}
                            {opp.already_applied ? (
                              <button
                                type="button"
                                onClick={() => setMainTab('applications')}
                                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#214C38]/30 bg-white px-4 text-sm font-bold text-[#214C38] hover:bg-[#E4F1E7]/60 sm:w-auto cursor-pointer"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                {tr('Track Application', 'आवेदन ट्रैक करें')} ({opp.application_status})
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={entitlement ? !entitlement.canApply : false}
                                onClick={() => {
                                  setSelectedOpp(opp);
                                  setApplyNote('');
                                }}
                                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#214C38] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#193B2B] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto cursor-pointer"
                              >
                                {tr('Apply Now', 'अभी आवेदन करें')}
                                <ArrowRight className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </SurfaceCard>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 2: MY APPLICATIONS & DUTY OFFERS */}
        {mainTab === 'applications' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {APPLICATION_FILTER_TABS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setAppFilter(f)}
                  className={`h-8 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    appFilter === f
                      ? 'border-[#1BA39C] bg-[#1BA39C] text-white'
                      : 'border-slate-200 bg-white text-[#4A5D75] hover:bg-slate-50'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading applications...
              </div>
            ) : filteredApplications.length === 0 ? (
              <SurfaceCard className="p-10 text-center">
                <BriefcaseMedical className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-bold text-[#172B4D]">No applications in "{appFilter}"</p>
                <p className="mt-1 text-xs text-[#4A5D75]">
                  Browse eligible masked opportunities in the Care Opportunities tab to express interest.
                </p>
              </SurfaceCard>
            ) : (
              <div className="space-y-4">
                {filteredApplications.map((app) => {
                  const isFormalClosed = ['Expired', 'Cancelled'].includes(app.offer_status || '');
                  const canRespondOffer =
                    ['Duty Offer Received', 'Offer Received'].includes(app.status) && !isFormalClosed;
                  const canWithdraw =
                    [
                      'Submitted',
                      'Under Admin Review',
                      'Under Review',
                      'Shortlisted',
                      'Duty Offer Received',
                      'Offer Received',
                      'Accepted',
                    ].includes(app.status) && !isFormalClosed;
                  const showConditions =
                    Boolean(expandedConditions[app.id]) ||
                    ['Viewed', 'Accepted', 'Assignment Confirmed'].includes(app.offer_status || '');

                  return (
                    <SurfaceCard key={app.id} className="p-5">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#1BA39C]">{app.duty_code}</span>
                            <StatusBadge status={app.status} />
                            {app.offer_status && <StatusBadge status={app.offer_status} />}
                            {app.risk_classification && <StatusBadge status={app.risk_classification} />}
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                              {app.care_mode || app.shift_type}
                            </span>
                          </div>
                          <h3 className="mt-1.5 text-base font-bold text-[#172B4D]">{app.title}</h3>
                          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A5D75]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#145DA0]" />
                              {app.locality}, {app.city}
                              {app.distance_km != null ? ` (~${app.distance_km} km away)` : ''}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {app.shift_type} • {app.duration_days} days from {app.start_date}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] text-slate-500">
                            Submitted: {new Date(app.submitted_at || app.created_at).toLocaleString()} • Last Updated:{' '}
                            {new Date(app.updated_at).toLocaleString()}
                            {app.offer_expires_at
                              ? ` • Offer Expires: ${new Date(app.offer_expires_at).toLocaleString()}`
                              : ''}
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="font-mono text-base font-bold text-[#172B4D] tabular-nums">
                            {app.compensation_display}
                          </p>
                          <p className="text-xs text-slate-500">{app.care_type}</p>
                        </div>
                      </div>

                      {app.offer_status === 'Sent' && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-[#F0F7FC] px-3 py-2 text-xs text-[#145DA0]">
                          <span>
                            Formal Duty Offer received. Please review the duty conditions before responding.
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleMarkViewed(app.id, app.offer_status)}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-[#145DA0] px-3 text-[11px] font-semibold text-white hover:bg-[#0F487D]"
                          >
                            Review Duty Conditions
                          </button>
                        </div>
                      )}

                      {showConditions && (app.offer_conditions || app.special_instructions) && (
                        <div className="mt-2.5 space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-[#4A5D75]">
                          {app.offer_conditions && (
                            <p>
                              <strong className="text-[#172B4D]">Duty Offer Conditions:</strong> {app.offer_conditions}
                            </p>
                          )}
                          {app.special_instructions && (
                            <p>
                              <strong className="text-[#172B4D]">Special Clinical Instructions:</strong>{' '}
                              {app.special_instructions}
                            </p>
                          )}
                        </div>
                      )}

                      {isFormalClosed && (
                        <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                          This duty offer is currently marked <strong>{app.offer_status}</strong> and is closed for responses.
                        </p>
                      )}

                      {app.status === 'Accepted' && (
                        <p className="mt-2.5 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-900">
                          You accepted this duty offer. Final assignment confirmation will be issued by Maruti Dreamkits Admin once family agreement is completed.
                        </p>
                      )}

                      {app.nurse_note && (
                        <p className="mt-2.5 text-xs text-[#4A5D75]">
                          <strong>Your Note:</strong> {app.nurse_note}
                        </p>
                      )}

                      {app.admin_note && (
                        <p className="mt-2 rounded-lg border border-blue-100 bg-[#F0F7FC] px-3 py-2 text-xs text-[#145DA0]">
                          <strong>Maruti Dreamkits Coordinator Remarks:</strong> {app.admin_note}
                        </p>
                      )}

                      {(canRespondOffer || canWithdraw) && (
                        <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                          {canRespondOffer && (
                            <p className="text-[11px] text-[#4A5D75]">
                              Note: Accepting a formal duty offer does not auto-confirm the assignment. Maruti Dreamkits Admin confirms the assignment after family agreement.
                            </p>
                          )}
                          <input
                            type="text"
                            value={notes[app.id] || ''}
                            onChange={(e) => setNotes((prev) => ({ ...prev, [app.id]: e.target.value }))}
                            placeholder={
                              canRespondOffer
                                ? 'Optional note or clarification question for Maruti Dreamkits Coordinator...'
                                : 'Optional reason if withdrawing application...'
                            }
                            className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            {canRespondOffer && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === app.id}
                                  onClick={() => setConfirmAction({ type: 'accept', app })}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 text-xs font-semibold text-white hover:bg-[#193B2B]"
                                >
                                  <FileCheck2 className="h-3.5 w-3.5" /> Accept Duty Offer
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === app.id}
                                  onClick={() => void handleRespond(app.id, 'clarify')}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#214C38] bg-white px-4 text-xs font-semibold text-[#214C38] hover:bg-[#E4F1E7]"
                                >
                                  <MessageSquare className="h-3.5 w-3.5" /> Request Clarification
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === app.id}
                                  onClick={() => setConfirmAction({ type: 'decline', app })}
                                  className="inline-flex h-9 items-center rounded-lg border border-[#D4E2D7] bg-white px-4 text-xs font-semibold text-[#4A5A52] hover:bg-[#F8F7F1]"
                                >
                                  Decline Offer
                                </button>
                              </>
                            )}
                            {canWithdraw && (
                              <button
                                type="button"
                                disabled={busyId === app.id}
                                onClick={() => setConfirmAction({ type: 'withdraw', app })}
                                className="inline-flex h-9 items-center rounded-lg border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                              >
                                Withdraw Application
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </SurfaceCard>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CONFIRMED DUTIES */}
        {mainTab === 'confirmed' && (
          <div className="space-y-4">
            <InlineNotice tone="info" title="Dedicated My Duties & Care Workspace">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Open <strong>My Duties & Assignments</strong> to manage confirmed/active shifts, log daily care tasks, record vital signs, and document shift handover notes.
                </span>
                <Link
                  href="/nurse/assignments"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#145DA0] px-3.5 text-xs font-semibold text-white hover:bg-[#0F487D]"
                >
                  Open My Assignments & Care Workspace
                </Link>
              </div>
            </InlineNotice>

            {confirmedDuties.length === 0 ? (
              <SurfaceCard className="p-10 text-center">
                <Calendar className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-bold text-[#172B4D]">No confirmed home-care assignments yet</p>
                <p className="mt-1 text-xs text-[#4A5D75]">
                  Once you accept a Duty Offer and Maruti Dreamkits Admin issues final confirmation, your active assignment schedule appears here.
                </p>
              </SurfaceCard>
            ) : (
              confirmedDuties.map((duty) => (
                <SurfaceCard key={duty.id} className="border-emerald-200 p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#1BA39C]">{duty.duty_code}</span>
                        <StatusBadge status={duty.status} />
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          {duty.care_mode}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-[#172B4D]">{duty.title}</h3>
                      <p className="mt-1 text-xs text-[#4A5D75]">
                        {duty.locality}, {duty.city} • {duty.shift_type} • Starts {duty.start_date} ({duty.duration_days}{' '}
                        days)
                      </p>
                    </div>
                    <p className="font-mono text-base font-bold text-[#172B4D] tabular-nums">
                      {duty.compensation_display}
                    </p>
                  </div>
                  {duty.admin_note && (
                    <p className="mt-3 rounded-lg bg-emerald-50/70 p-3 text-xs text-emerald-900">
                      <strong>Coordinator Confirmation Brief:</strong> {duty.admin_note}
                    </p>
                  )}
                  <div className="mt-3 flex justify-end">
                    <Link
                      href="/nurse/assignments"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#145DA0] bg-white px-3 text-xs font-semibold text-[#145DA0] hover:bg-[#E8F4FB]"
                    >
                      Go to Care Workspace
                    </Link>
                  </div>
                </SurfaceCard>
              ))
            )}
          </div>
        )}
      </div>

      {/* Inspect & Apply Responsive ModalSheet */}
      <ModalSheet
        open={Boolean(selectedOpp)}
        onClose={() => setSelectedOpp(null)}
        title={selectedOpp ? `${selectedOpp.duty_code} — ${selectedOpp.title}` : ''}
        subtitle={
          selectedOpp
            ? `${selectedOpp.locality}, ${selectedOpp.city}${selectedOpp.approx_distance_km != null ? ` (~${selectedOpp.approx_distance_km} km away)` : ''}`
            : ''
        }
      >
        {selectedOpp && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3.5 text-xs">
              <div>
                <p className="text-[#5A6C62]">General Locality</p>
                <p className="font-semibold text-[#29332D]">
                  {selectedOpp.locality}, {selectedOpp.city}
                  {selectedOpp.approx_distance_km != null ? ` (~${selectedOpp.approx_distance_km} km)` : ''}
                </p>
              </div>
              <div>
                <p className="text-[#5A6C62]">Care Mode & Frequency</p>
                <p className="font-semibold text-[#29332D]">
                  {selectedOpp.care_mode} • {selectedOpp.duty_frequency}
                </p>
              </div>
              <div>
                <p className="text-[#5A6C62]">Shift & Start Date</p>
                <p className="font-semibold text-[#29332D]">
                  {selectedOpp.shift_type} • {selectedOpp.start_date} ({selectedOpp.duration_days}d)
                </p>
              </div>
              <div>
                <p className="text-[#5A6C62]">Approx. Compensation</p>
                <p className="font-mono font-bold text-[#214C38]">{selectedOpp.compensation_display}</p>
              </div>
            </div>

            {selectedOpp.care_notes && (
              <div className="rounded-xl border border-[#DCE8DF] p-3 text-xs text-[#4A5A52]">
                <p className="font-bold text-[#29332D]">General Care Requirements (Masked)</p>
                <p className="mt-1 leading-relaxed">{selectedOpp.care_notes}</p>
              </div>
            )}

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Important Marketplace Notice:</strong> Submitting an application expresses your interest to Maruti Dreamkits Admin and is <strong>not</strong> a confirmed assignment. Family identity and residential address remain protected.
              {entitlement && entitlement.monthlyLimit >= 0 && (
                <span className="mt-1 block">
                  This submission uses <strong>1</strong> of your{' '}
                  <strong>
                    {entitlement.remainingThisMonth}/{entitlement.monthlyLimit}
                  </strong>{' '}
                  remaining monthly application{entitlement.monthlyLimit === 1 ? '' : 's'} ({entitlement.planName}, resets{' '}
                  {entitlement.resetsOnLabel}), even if you later withdraw.
                </span>
              )}
            </div>

            <form onSubmit={(e) => void handleApply(e)} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#29332D]">
                  Optional Note to Maruti Dreamkits Coordinator
                </label>
                <textarea
                  rows={3}
                  value={applyNote}
                  onChange={(e) => setApplyNote(e.target.value)}
                  placeholder="Share relevant experience, earliest availability, or commute notes..."
                  className="w-full rounded-xl border border-[#D4E2D7] px-3 py-2 text-sm"
                />
              </div>

              {entitlement && !entitlement.canApply ? (
                <InlineNotice tone="warning" title="Monthly Application Allowance Reached">
                  You have used {entitlement.usedThisMonth}/{entitlement.monthlyLimit} application(s) on {entitlement.planName} for {entitlement.currentMonthIst} (IST). Your allowance resets on {entitlement.resetsOnLabel}.
                </InlineNotice>
              ) : (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedOpp(null)}
                    className="h-10 rounded-xl border border-[#D4E2D7] bg-white px-4 text-xs font-semibold text-[#29332D] hover:bg-[#F8F7F1]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={applyBusy}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#214C38] px-5 text-xs font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60"
                  >
                    {applyBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    Submit Application
                  </button>
                </div>
              )}
            </form>
          </div>
        )}
      </ModalSheet>

      {/* Confirm Withdraw / Accept Offer / Decline Offer */}
      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'withdraw'
            ? `Withdraw Application for ${confirmAction.app.duty_code}?`
            : confirmAction?.type === 'accept'
              ? `Accept Formal Duty Offer ${confirmAction.app.duty_code}?`
              : `Decline Formal Duty Offer ${confirmAction?.app?.duty_code || ''}?`
        }
        description={
          confirmAction?.type === 'withdraw'
            ? 'Withdrawing cancels your expression of interest for this opportunity. Note that withdrawn applications still count toward your monthly application allowance.'
            : confirmAction?.type === 'accept'
              ? 'Accepting confirms your availability for the listed shift conditions. Maruti Dreamkits Admin will issue final assignment confirmation after family agreement.'
              : 'Declining informs the Maruti Dreamkits Care Coordinator that you are unavailable for this duty offer.'
        }
        confirmLabel={
          confirmAction?.type === 'withdraw'
            ? 'Yes, Withdraw Application'
            : confirmAction?.type === 'accept'
              ? 'Yes, Accept Offer'
              : 'Yes, Decline Offer'
        }
        tone={confirmAction?.type === 'accept' ? 'primary' : 'danger'}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!confirmAction) return;
          const { type, app } = confirmAction;
          setConfirmAction(null);
          if (type === 'withdraw') {
            void handleWithdraw(app.id);
          } else {
            void handleRespond(app.id, type);
          }
        }}
      />
    </WorkspaceShell>
  );
}
