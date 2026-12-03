import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Search,
  Send,
  Sparkles,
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

export function AdminDutiesPage() {
  const { meta } = useAuth();
  const [viewTab, setViewTab] = useState<'opportunities' | 'applications'>('opportunities');
  const [duties, setDuties] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [appStatusFilter, setAppStatusFilter] = useState('All');
  const [appSearch, setAppSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Create Care Opportunity form (including Admin-only protected family details)
  const [form, setForm] = useState({
    title: '',
    care_type: 'General & Elderly Home Care',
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
    care_notes: '',
    // Protected Admin-only fields (never shown to nurses)
    family_contact_name: '',
    family_phone: '',
    exact_address: '',
    patient_private_notes: '',
  });
  const [creating, setCreating] = useState(false);

  // AI Match ranking per duty
  const [matchBusyId, setMatchBusyId] = useState<number | null>(null);
  const [matchesByDuty, setMatchesByDuty] = useState<Record<number, any[]>>({});
  const [offeringKey, setOfferingKey] = useState<string | null>(null);

  // Action modal for Admin transitions (Under Admin Review / Shortlist / Not Selected / Send Duty Offer / Confirm)
  const [actionModal, setActionModal] = useState<{
    offer: any;
    targetStatus: string;
    title: string;
    description: string;
    confirmLabel: string;
    tone: 'primary' | 'success' | 'warning' | 'danger';
    isConfirmEndpoint?: boolean;
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const appParams = new URLSearchParams();
      if (appStatusFilter !== 'All') appParams.set('status', appStatusFilter);
      if (appSearch.trim()) appParams.set('q', appSearch.trim());

      const [dutiesRes, appsRes] = await Promise.all([
        apiRequest('/api/admin/duties'),
        apiRequest(`/api/admin/marketplace/applications${appParams.toString() ? `?${appParams.toString()}` : ''}`),
      ]);
      setDuties(dutiesRes.duties || []);
      setApplications(appsRes.applications || []);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load marketplace duties & applications.' });
    } finally {
      setLoading(false);
    }
  }, [appStatusFilter, appSearch]);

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
        text: `Care opportunity ${res.duty?.duty_code || ''} published. Notified ${res.notifiedCount ?? 0} eligible Approved nurse(s). Family contact details remain Admin-only.`,
      });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not create opportunity.' });
    } finally {
      setCreating(false);
    }
  };

  const handleRunMatch = async (dutyId: number) => {
    setMatchBusyId(dutyId);
    setNotice(null);
    try {
      const res = await apiRequest(`/api/admin/duties/${dutyId}/match`, { method: 'POST' });
      setMatchesByDuty((prev) => ({ ...prev, [dutyId]: res.candidates || [] }));
      if ((res.candidates || []).length === 0) {
        setNotice({ tone: 'error', text: res.message || 'No eligible Approved nurses found for this duty.' });
      }
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Gemini AI matching failed.' });
    } finally {
      setMatchBusyId(null);
    }
  };

  const handleSendOffer = async (dutyId: number, candidate: any) => {
    const key = `${dutyId}-${candidate.nurseId}`;
    setOfferingKey(key);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/duties/${dutyId}/offer`, {
        method: 'POST',
        body: {
          nurseId: candidate.nurseId,
          distanceKm: candidate.distanceKm,
          matchScore: candidate.matchScore,
          matchReason: candidate.rationale,
          adminNote: `Matched via eligibility & AI ranking (${candidate.matchScore}% fit).`,
        },
      });
      setNotice({ tone: 'success', text: `Duty offer sent to ${candidate.fullName}.` });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Failed to send offer.' });
    } finally {
      setOfferingKey(null);
    }
  };

  const handleConfirmModalAction = async (reason: string) => {
    if (!actionModal) return;
    setActionBusy(true);
    try {
      if (actionModal.isConfirmEndpoint) {
        await apiRequest(`/api/admin/duties/offers/${actionModal.offer.id}/confirm`, {
          method: 'POST',
          body: { reason },
        });
      } else {
        await apiRequest(`/api/admin/duties/offers/${actionModal.offer.id}/status`, {
          method: 'POST',
          body: { status: actionModal.targetStatus, reason },
        });
      }
      setNotice({
        tone: 'success',
        text: `Updated ${actionModal.offer.nurse_name}'s application to "${actionModal.targetStatus}".`,
      });
      setActionModal(null);
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to update application status.' });
    } finally {
      setActionBusy(false);
    }
  };

  const openTransitionModal = (offer: any, targetStatus: string) => {
    const config: Record<
      string,
      { title: string; description: string; confirmLabel: string; tone: 'primary' | 'success' | 'warning' | 'danger'; isConfirmEndpoint?: boolean }
    > = {
      'Under Admin Review': {
        title: `Move to Under Admin Review: ${offer.nurse_name}`,
        description: 'Marks this nurse application as actively under Admin coordinator review and notifies the nurse.',
        confirmLabel: 'Mark Under Review',
        tone: 'primary',
      },
      Shortlisted: {
        title: `Shortlist Nurse: ${offer.nurse_name}`,
        description: 'Marks this nurse as Shortlisted for the care opportunity and sends a shortlist notification.',
        confirmLabel: 'Confirm Shortlist',
        tone: 'success',
      },
      'Not Selected': {
        title: `Mark Not Selected: ${offer.nurse_name}`,
        description: 'Closes this nurse application as Not Selected and shares your coordinator remarks.',
        confirmLabel: 'Mark Not Selected',
        tone: 'danger',
      },
      'Duty Offer Received': {
        title: `Send Formal Duty Offer to ${offer.nurse_name}`,
        description: 'Dispatches a formal Duty Offer to this nurse. Patient/family private contact details remain protected until final assignment confirmation.',
        confirmLabel: 'Send Duty Offer',
        tone: 'primary',
      },
      'Assignment Confirmed': {
        title: `Confirm Final Assignment: ${offer.nurse_name}`,
        description: 'Confirms this nurse for the care opportunity, marks the duty Assigned, notifies the nurse, and logs your coordinator note.',
        confirmLabel: 'Confirm Assignment',
        tone: 'success',
        isConfirmEndpoint: true,
      },
    };
    const c = config[targetStatus];
    if (!c) return;
    setActionModal({ offer, targetStatus, ...c });
  };

  const renderOfferActions = (o: any, dutyStatus?: string) => {
    const isDutyAssigned = dutyStatus === 'Assigned';
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Link
          href={`/admin/applications/${o.nurse_id}`}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-[#172B4D] hover:bg-slate-50"
        >
          Profile <ExternalLink className="h-3 w-3" />
        </Link>
        {o.status === 'Submitted' && (
          <button
            type="button"
            onClick={() => openTransitionModal(o, 'Under Admin Review')}
            className="inline-flex h-8 items-center rounded-lg border border-[#145DA0] bg-white px-2.5 text-[11px] font-semibold text-[#145DA0] hover:bg-[#E8F4FB]"
          >
            Under Review
          </button>
        )}
        {['Submitted', 'Under Admin Review', 'Not Selected'].includes(o.status) && !isDutyAssigned && (
          <button
            type="button"
            onClick={() => openTransitionModal(o, 'Shortlisted')}
            className="inline-flex h-8 items-center rounded-lg bg-[#1BA39C] px-2.5 text-[11px] font-semibold text-white hover:bg-[#158882]"
          >
            Shortlist
          </button>
        )}
        {['Submitted', 'Under Admin Review', 'Shortlisted', 'Declined', 'Withdrawn'].includes(o.status) && !isDutyAssigned && (
          <button
            type="button"
            onClick={() => openTransitionModal(o, 'Duty Offer Received')}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#145DA0] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0F487D]"
          >
            <Send className="h-3 w-3" /> Send Duty Offer
          </button>
        )}
        {o.status === 'Accepted' && !isDutyAssigned && (
          <button
            type="button"
            onClick={() => openTransitionModal(o, 'Assignment Confirmed')}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-[11px] font-semibold text-white hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Assignment
          </button>
        )}
        {['Submitted', 'Under Admin Review', 'Shortlisted', 'Duty Offer Received', 'Accepted'].includes(o.status) && !isDutyAssigned && (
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
          title="Admin Marketplace: Care Opportunities & Nurse Applications"
          subtitle="Publish masked care opportunities, review incoming nurse applications, shortlist candidates, send formal duty offers, and confirm assignments while protecting family privacy."
          action={
            <button
              type="button"
              onClick={() => {
                setViewTab('opportunities');
                setShowCreate((v) => !v);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-sm font-semibold text-white hover:bg-[#0F487D]"
            >
              <Plus className="h-4 w-4" /> {showCreate ? 'Close Form' : 'New Care Opportunity'}
            </button>
          }
        />

        {/* Workspace Switcher */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setViewTab('opportunities')}
            className={`h-9 rounded-lg border px-4 text-xs font-semibold transition-colors ${
              viewTab === 'opportunities'
                ? 'border-[#145DA0] bg-[#145DA0] text-white'
                : 'border-slate-200 bg-white text-[#4A5D75] hover:bg-slate-50'
            }`}
          >
            Care Opportunities & AI Match ({duties.length})
          </button>
          <button
            type="button"
            onClick={() => setViewTab('applications')}
            className={`h-9 rounded-lg border px-4 text-xs font-semibold transition-colors ${
              viewTab === 'applications'
                ? 'border-[#145DA0] bg-[#145DA0] text-white'
                : 'border-slate-200 bg-white text-[#4A5D75] hover:bg-slate-50'
            }`}
          >
            Nurse Applications Review ({applications.length})
            {pendingReviewAppsCount > 0 ? ` • ${pendingReviewAppsCount} Actionable` : ''}
          </button>
        </div>

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {/* CREATE OPPORTUNITY FORM */}
        {showCreate && viewTab === 'opportunities' && (
          <SurfaceCard className="p-6">
            <h2 className="text-base font-bold text-[#172B4D]">Publish Masked Home-Care Opportunity</h2>
            <p className="mt-0.5 text-xs text-[#4A5D75]">
              Only masked location, care category, shift mode, and general care notes are visible to eligible Approved nurses. Protected family fields below remain strictly Admin-only.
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
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                    General Care Requirements (Masked — Shown to Eligible Nurses)
                  </label>
                  <textarea
                    rows={2}
                    value={form.care_notes}
                    onChange={(e) => setForm({ ...form, care_notes: e.target.value })}
                    placeholder="Enter general care scope only. NEVER include patient/family name, phone, or exact house address here."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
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
                </div>
              </div>

              {/* Strictly Admin-Only Protected Family Details */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <Lock className="h-4 w-4" />
                  Admin-Only Protected Family & Patient Details (Strictly Masked — Never Returned to Nurse APIs)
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

        {/* TAB 1: CARE OPPORTUNITIES */}
        {viewTab === 'opportunities' && (
          <>
            {loading ? (
              <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading care opportunities...
              </div>
            ) : (
              <div className="space-y-5">
                {duties.map((duty) => {
                  const aiMatches = matchesByDuty[duty.id] || [];
                  return (
                    <SurfaceCard key={duty.id} className="space-y-4 p-5">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#1BA39C]">{duty.duty_code}</span>
                            <StatusBadge status={duty.status} />
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-[#172B4D]">
                              {duty.care_mode || duty.shift_type}
                            </span>
                            {!duty.show_compensation && (
                              <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                Payout Masked
                              </span>
                            )}
                            {duty.require_verified_badge === 1 && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                <Award className="h-3 w-3" /> Verified Badge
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

                        {duty.status !== 'Assigned' && (
                          <button
                            type="button"
                            disabled={matchBusyId === duty.id}
                            onClick={() => void handleRunMatch(duty.id)}
                            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#1BA39C] bg-[#E8F7F6] px-3.5 text-xs font-semibold text-[#116E69] hover:bg-[#d8f1ef]"
                          >
                            {matchBusyId === duty.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            Run Gemini AI Match Ranking
                          </button>
                        )}
                      </div>

                      {duty.care_notes && (
                        <p className="rounded-lg bg-slate-50 p-3 text-xs text-[#4A5D75]">{duty.care_notes}</p>
                      )}

                      {(duty.family_contact_name || duty.family_phone || duty.exact_address) && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs text-amber-900">
                          <span className="inline-flex items-center gap-1 font-bold">
                            <Lock className="h-3.5 w-3.5" /> Admin-Only Family Brief:
                          </span>{' '}
                          {duty.family_contact_name || '—'}
                          {duty.family_phone ? ` • ${duty.family_phone}` : ''}
                          {duty.exact_address ? ` • ${duty.exact_address}` : ''}
                        </div>
                      )}

                      {/* Incoming Applications & Sent Offers */}
                      {duty.offers?.length > 0 && (
                        <div className="space-y-2 border-t border-slate-100 pt-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Nurse Applications & Duty Offers ({duty.offers.length})
                          </p>
                          {duty.offers.map((o: any) => (
                            <div
                              key={o.id}
                              className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3 text-xs sm:flex-row sm:items-center"
                            >
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-[#172B4D]">{o.nurse_name}</span>
                                  <StatusBadge status={o.status} />
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                                    {o.source === 'nurse_application' ? 'Nurse Applied' : 'Admin Offered'}
                                  </span>
                                  {o.plan_code === 'pro' && (
                                    <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                                      Nurse Pro
                                    </span>
                                  )}
                                  {o.ai_match_score != null && (
                                    <span className="font-mono text-[11px] text-slate-500">
                                      AI Fit: {o.ai_match_score}%
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  {o.qualification || '—'} • {o.experience_years || 0} yrs • {o.nurse_city} • Badge:{' '}
                                  {o.badge_status} • Police: {o.police_status}
                                </p>
                                {o.nurse_note && <p className="text-[#4A5D75]">Nurse Note: {o.nurse_note}</p>}
                                {o.admin_note && <p className="text-[#145DA0]">Admin Note: {o.admin_note}</p>}
                              </div>
                              {renderOfferActions(o, duty.status)}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* AI Ranked Candidates */}
                      {aiMatches.length > 0 && (
                        <div className="space-y-2 border-t border-slate-100 pt-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#145DA0]">
                            Gemini AI Ranked Eligible Nurses (Human Admin selects who to offer)
                          </p>
                          <div className="space-y-2">
                            {aiMatches.map((c) => {
                              const key = `${duty.id}-${c.nurseId}`;
                              return (
                                <div
                                  key={c.nurseId}
                                  className="flex flex-col justify-between gap-3 rounded-lg border border-blue-100 bg-[#F0F7FC]/60 p-3 text-xs sm:flex-row sm:items-center"
                                >
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Link
                                        href={`/admin/applications/${c.nurseId}`}
                                        className="font-bold text-[#145DA0] hover:underline"
                                      >
                                        {c.fullName}
                                      </Link>
                                      <span className="rounded bg-[#145DA0] px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                                        {c.matchScore}% Match
                                      </span>
                                      {c.verifiedBadge && <StatusBadge status="Verified" />}
                                      {c.distanceKm != null && (
                                        <span className="font-mono text-slate-600">~{c.distanceKm} km away</span>
                                      )}
                                    </div>
                                    <p className="mt-1 text-[#4A5D75]">{c.rationale}</p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={offeringKey === key}
                                    onClick={() => void handleSendOffer(duty.id, c)}
                                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#145DA0] px-3 text-xs font-semibold text-white hover:bg-[#0F487D]"
                                  >
                                    {offeringKey === key ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Send className="h-3.5 w-3.5" />
                                    )}
                                    Send Duty Offer
                                  </button>
                                </div>
                              );
                            })}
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

        {/* TAB 2: NURSE APPLICATIONS REVIEW QUEUE */}
        {viewTab === 'applications' && (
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
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {app.plan_name || 'Nurse Free'}
                          </span>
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
      </div>

      <ConfirmModal
        open={Boolean(actionModal)}
        title={actionModal?.title || ''}
        description={actionModal?.description || ''}
        confirmLabel={actionModal?.confirmLabel || 'Confirm'}
        tone={actionModal?.tone || 'primary'}
        requireReason
        reasonLabel="Coordinator Audit Note"
        reasonPlaceholder="Enter a clear note shared with the nurse and saved to the compliance audit log..."
        busy={actionBusy}
        onClose={() => setActionModal(null)}
        onConfirm={handleConfirmModalAction}
      />
    </WorkspaceShell>
  );
}
