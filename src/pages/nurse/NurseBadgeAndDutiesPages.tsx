import { type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Award,
  BriefcaseMedical,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck2,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/auth-context';

export function NurseVerifiedBadgePage() {
  const { meta, user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Payment checkout state
  const [paymentMethod, setPaymentMethod] = useState('UPI (Google Pay / PhonePe — Test Checkout)');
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
        body: { paymentMethod, policyAgreed },
      });
      await load();
      setNotice({ tone: 'success', text: '₹500 assessment fee recorded! Book your in-person assessment slot below.' });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Payment could not be completed.' });
    } finally {
      setBusy(false);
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

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Get Verified with Maruti Dreamkits"
          subtitle="Optional ₹500 in-person verification & assessment to earn your Verified Badge."
          action={<StatusBadge status={badge?.badge_status || 'Not Applied'} />}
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
              Your current application status is <strong>{profile.application_status}</strong>. Basic onboarding and Admin approval are completely free. Once Admin approves your profile, the optional ₹500 Verified Badge assessment opens here.
            </p>
          </SurfaceCard>
        ) : (
          <div className="space-y-6">
            {/* Active Verified Badge Digital Credential Card */}
            {badge?.badge_status === 'Verified' && (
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
                        Issued: {badge.badge_issued_at?.slice(0, 10)} • Valid Until: {badge.badge_expires_at} • Receipt: {badge.receipt_number}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status="Verified" />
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
                  Certified by Maruti Dreamkits internal verification and practical skills assessment.
                </p>
              </SurfaceCard>
            )}

            {/* Programme Overview & Policy */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <SurfaceCard className="p-6 lg:col-span-5">
                <h2 className="text-base font-bold text-[#172B4D]">What the ₹500 Assessment Includes</h2>
                <p className="mt-1 text-xs text-[#4A5D75]">
                  One-time annual assessment by a senior nurse assessor.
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
                    Documented clinical & family communication rubric scored by Maruti Dreamkits staff
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1BA39C]" />
                    Priority eligibility for high-trust home-care duties requiring the Verified Badge
                  </li>
                </ul>

                <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                  <strong>Clear Fee Policy:</strong> Paying ₹500 books your assessment and never automatically grants the badge. Approval is issued strictly after passing the documented in-person staff evaluation.
                </div>
              </SurfaceCard>

              <div className="space-y-6 lg:col-span-7">
                {/* Step 1: Payment */}
                <SurfaceCard className="p-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CreditCard className="h-5 w-5 text-[#145DA0]" />
                      <h3 className="text-base font-bold text-[#172B4D]">Step 1: ₹500 Assessment Fee</h3>
                    </div>
                    <StatusBadge status={badge?.payment_status || 'Not Paid'} />
                  </div>

                  {badge?.payment_status === 'Paid' ? (
                    <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
                      <p className="font-bold text-emerald-900">Payment Confirmed — ₹500.00</p>
                      <p className="mt-1 font-mono text-xs text-emerald-800">
                        Receipt: {badge.receipt_number} • Method: {badge.payment_method} • Paid: {badge.paid_at?.slice(0, 10)}
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handlePay(e)} className="mt-4 space-y-4">
                      <div>
                        <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Payment Mode</label>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                        >
                          <option value="UPI (Google Pay / PhonePe — Test Checkout)">UPI (Google Pay / PhonePe — Test Checkout)</option>
                          <option value="Debit / RuPay Card (Test Checkout)">Debit / RuPay Card (Test Checkout)</option>
                          <option value="NetBanking (Test Checkout)">NetBanking (Test Checkout)</option>
                        </select>
                      </div>

                      <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#4A5D75]">
                        <input
                          type="checkbox"
                          checked={policyAgreed}
                          onChange={(e) => setPolicyAgreed(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                        />
                        <span>
                          I understand the ₹500 fee covers physical verification and practical assessment, and the Maruti Dreamkits Verified Badge is awarded only upon passing staff evaluation.
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={busy || !policyAgreed}
                        className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D] disabled:opacity-50"
                      >
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                        Pay ₹500 & Generate Receipt
                      </button>
                    </form>
                  )}
                </SurfaceCard>

                {/* Step 2: Slot Scheduler */}
                <SurfaceCard className="p-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Calendar className="h-5 w-5 text-[#1BA39C]" />
                      <h3 className="text-base font-bold text-[#172B4D]">Step 2: In-Person Assessment Slot</h3>
                    </div>
                    <StatusBadge status={badge?.assessment_status || 'Not Started'} />
                  </div>

                  {badge?.payment_status !== 'Paid' ? (
                    <p className="mt-3 text-sm text-slate-500">
                      Complete Step 1 (₹500 payment) to unlock the Assessment Slot Scheduler.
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

                      {badge.badge_status !== 'Verified' && (
                        <button
                          type="submit"
                          disabled={busy}
                          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D] disabled:opacity-50"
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
    </WorkspaceShell>
  );
}

export function NurseDutiesPage() {
  const [offers, setOffers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'new' | 'upcoming' | 'other'>('new');
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/duties/my');
      setOffers(res.offers || []);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load duty offers.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRespond = async (offerId: number, action: 'accept' | 'decline' | 'clarify') => {
    setBusyId(offerId);
    setNotice(null);
    try {
      await apiRequest(`/api/duties/offers/${offerId}/respond`, {
        method: 'POST',
        body: { action, note: notes[offerId] || '' },
      });
      await load();
      setNotice({ tone: 'success', text: 'Your response has been sent to the Maruti Dreamkits Care Coordinator.' });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to submit response.' });
    } finally {
      setBusyId(null);
    }
  };

  const filtered = offers.filter((o) => {
    if (tab === 'new') return o.status === 'Pending' || o.status === 'Clarification Requested';
    if (tab === 'upcoming') return o.status === 'Accepted' || o.status === 'Confirmed';
    return o.status === 'Declined' || o.status === 'Withdrawn';
  });

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="My Care Duties & Offers"
          subtitle="Review home-care assignments matched to your approved skills and travel radius. Patient address & phone remain protected until Admin confirms final assignment."
        />

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'new', label: 'New Offers & Clarifications' },
            { id: 'upcoming', label: 'Accepted & Confirmed Duties' },
            { id: 'other', label: 'Declined / Closed' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`h-9 rounded-lg border px-4 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'border-[#145DA0] bg-[#145DA0] text-white'
                  : 'border-slate-200 bg-white text-[#4A5D75] hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading duties...
          </div>
        ) : filtered.length === 0 ? (
          <SurfaceCard className="p-10 text-center">
            <BriefcaseMedical className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-bold text-[#172B4D]">No duties in this view right now</p>
            <p className="mt-1 text-xs text-[#4A5D75]">
              Once your profile is Approved, Maruti Dreamkits care coordinators match and send suitable local duty offers here.
            </p>
          </SurfaceCard>
        ) : (
          <div className="space-y-4">
            {filtered.map((offer) => (
              <SurfaceCard key={offer.id} className="p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#1BA39C]">{offer.duty_code}</span>
                      <StatusBadge status={offer.status} />
                      {offer.require_verified_badge === 1 && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          <ShieldCheck className="h-3 w-3" /> Verified Badge Priority
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-[#172B4D]">{offer.title}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A5D75]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#145DA0]" />
                        {offer.locality}, {offer.city}
                        {offer.distance_km != null ? ` (~${offer.distance_km} km away)` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {offer.shift_type} • {offer.duration_days} days from {offer.start_date}
                      </span>
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-mono text-lg font-bold text-[#172B4D] tabular-nums">
                      ₹{offer.daily_payout}/day
                    </p>
                    <p className="text-xs text-slate-500">{offer.care_type}</p>
                  </div>
                </div>

                {offer.care_notes && (
                  <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-[#4A5D75]">
                    {offer.care_notes}
                  </p>
                )}

                {offer.admin_note && (
                  <p className="mt-2 text-xs text-[#145DA0]">
                    <strong>Coordinator Note:</strong> {offer.admin_note}
                  </p>
                )}

                {offer.status === 'Pending' && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                    <input
                      type="text"
                      value={notes[offer.id] || ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [offer.id]: e.target.value }))}
                      placeholder="Optional note or clarification question for the coordinator..."
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === offer.id}
                        onClick={() => void handleRespond(offer.id, 'accept')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <FileCheck2 className="h-3.5 w-3.5" /> Accept Offer
                      </button>
                      <button
                        type="button"
                        disabled={busyId === offer.id}
                        onClick={() => void handleRespond(offer.id, 'clarify')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#145DA0] bg-white px-4 text-xs font-semibold text-[#145DA0] hover:bg-[#E8F4FB]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" /> Request Clarification
                      </button>
                      <button
                        type="button"
                        disabled={busyId === offer.id}
                        onClick={() => void handleRespond(offer.id, 'decline')}
                        className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}
              </SurfaceCard>
            ))}
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
