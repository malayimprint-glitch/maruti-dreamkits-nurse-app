import { type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Loader2,
  MapPin,
  Plus,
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
  const [duties, setDuties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Create Duty form
  const [form, setForm] = useState({
    title: '',
    care_type: 'Post-Surgical Recovery',
    locality: '',
    city: 'Pune',
    lat: 18.5204 as number | null,
    lng: 73.8567 as number | null,
    shift_type: '12-Hour Day (8 AM – 8 PM)',
    start_date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    duration_days: 14,
    daily_payout: 1500,
    required_skills: ['vital_signs', 'post_surgical'] as string[],
    require_verified_badge: false,
    care_notes: '',
  });
  const [creating, setCreating] = useState(false);

  // AI Match ranking per duty
  const [matchBusyId, setMatchBusyId] = useState<number | null>(null);
  const [matchesByDuty, setMatchesByDuty] = useState<Record<number, any[]>>({});
  const [offeringKey, setOfferingKey] = useState<string | null>(null);

  // Confirm final assignment modal
  const [confirmOffer, setConfirmOffer] = useState<any>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/admin/duties');
      setDuties(res.duties || []);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load duties.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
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
      await apiRequest('/api/admin/duties', { method: 'POST', body: form });
      setShowCreate(false);
      setNotice({ tone: 'success', text: 'Care duty requirement created. Run Gemini AI Match Ranking to find eligible nurses.' });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not create duty.' });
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

  const handleConfirmAssignment = async (reason: string) => {
    if (!confirmOffer) return;
    setConfirmBusy(true);
    try {
      await apiRequest(`/api/admin/duties/offers/${confirmOffer.id}/confirm`, {
        method: 'POST',
        body: { reason },
      });
      setConfirmOffer(null);
      setNotice({ tone: 'success', text: `Final assignment confirmed for ${confirmOffer.nurse_name}.` });
      await load();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to confirm assignment.' });
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Care Duty Management & AI Matching"
          subtitle="Create home-care requirements, filter Approved/Verified nurses by proximity & skills, rank matches with Gemini AI, and confirm final assignments."
          action={
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-sm font-semibold text-white hover:bg-[#0F487D]"
            >
              <Plus className="h-4 w-4" /> {showCreate ? 'Close Form' : 'New Care Duty'}
            </button>
          }
        />

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {showCreate && (
          <SurfaceCard className="p-6">
            <h2 className="text-base font-bold text-[#172B4D]">Create Home-Care Duty Requirement</h2>
            <form onSubmit={(e) => void handleCreateDuty(e)} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Duty Title *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., Post-Cardiac Surgery Home Nursing"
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
                    <option>Post-Surgical Recovery</option>
                    <option>Elderly Home Care</option>
                    <option>Mother & Newborn Care</option>
                    <option>Palliative Care</option>
                    <option>ICU / Ventilator Home Care</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Locality *</label>
                  <input
                    type="text"
                    required
                    value={form.locality}
                    onChange={(e) => setForm({ ...form, locality: e.target.value })}
                    placeholder="e.g., Baner, Kothrud, Indiranagar"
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
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Shift Type</label>
                  <select
                    value={form.shift_type}
                    onChange={(e) => setForm({ ...form, shift_type: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option>Day Shift (8h)</option>
                    <option>12-Hour Day (8 AM – 8 PM)</option>
                    <option>12-Hour Night (8 PM – 8 AM)</option>
                    <option>24-Hour Live-in</option>
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Start Date *</label>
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
                      min={500}
                      value={form.daily_payout}
                      onChange={(e) => setForm({ ...form, daily_payout: Number(e.target.value) })}
                      className="h-10 w-full rounded-lg border border-slate-300 px-2 font-mono text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">
                  Pin Duty Locality on Google Maps (for distance calculation)
                </label>
                <ServiceAreaMap
                  lat={form.lat}
                  lng={form.lng}
                  showRadius={false}
                  placeholder="Search care requirement locality (e.g., Baner, Pune)"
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <textarea
                  rows={2}
                  value={form.care_notes}
                  onChange={(e) => setForm({ ...form, care_notes: e.target.value })}
                  placeholder="Anonymized clinical care summary (do not enter patient private phone/address here)..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                />
                <label className="flex items-center gap-2 text-xs font-semibold text-[#172B4D]">
                  <input
                    type="checkbox"
                    checked={form.require_verified_badge}
                    onChange={(e) => setForm({ ...form, require_verified_badge: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                  />
                  Require active ₹500 Maruti Dreamkits Verified Badge for this duty
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D]"
                >
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Care Duty
                </button>
              </div>
            </form>
          </SurfaceCard>
        )}

        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading duties...
          </div>
        ) : (
          <div className="space-y-5">
            {duties.map((duty) => {
              const aiMatches = matchesByDuty[duty.id] || [];
              return (
                <SurfaceCard key={duty.id} className="p-5 space-y-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#1BA39C]">{duty.duty_code}</span>
                        <StatusBadge status={duty.status} />
                        {duty.require_verified_badge === 1 && (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <Award className="h-3 w-3" /> Verified Badge Only
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-[#172B4D]">{duty.title}</h3>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-[#4A5D75]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#145DA0]" /> {duty.locality}, {duty.city}
                        </span>
                        <span>{duty.shift_type}</span>
                        <span>Starts {duty.start_date} ({duty.duration_days} days)</span>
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

                  {/* Existing Offers */}
                  {duty.offers?.length > 0 && (
                    <div className="space-y-2 border-t border-slate-100 pt-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Sent Offers & Nurse Responses
                      </p>
                      {duty.offers.map((o: any) => (
                        <div
                          key={o.id}
                          className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3 text-xs sm:flex-row sm:items-center"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#172B4D]">{o.nurse_name}</span>
                              <StatusBadge status={o.status} />
                              {o.ai_match_score != null && (
                                <span className="font-mono text-[11px] text-slate-500">
                                  AI Fit: {o.ai_match_score}%
                                </span>
                              )}
                            </div>
                            {o.nurse_note && <p className="mt-1 text-[#4A5D75]">Nurse Note: {o.nurse_note}</p>}
                          </div>
                          {o.status === 'Accepted' && duty.status !== 'Assigned' && (
                            <button
                              type="button"
                              onClick={() => setConfirmOffer(o)}
                              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Final Assignment
                            </button>
                          )}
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
                                  <span className="font-bold text-[#172B4D]">{c.fullName}</span>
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
                                Send Offer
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
      </div>

      <ConfirmModal
        open={Boolean(confirmOffer)}
        title={`Confirm Final Assignment: ${confirmOffer?.nurse_name || ''}`}
        description="Confirming this assignment marks the duty Assigned, notifies the nurse, and logs your coordinator note."
        confirmLabel="Confirm Assignment"
        tone="success"
        requireReason
        reasonLabel="Coordinator Confirmation Note"
        reasonPlaceholder="e.g., Family confirmed start time and shift handover details."
        busy={confirmBusy}
        onClose={() => setConfirmOffer(null)}
        onConfirm={handleConfirmAssignment}
      />
    </WorkspaceShell>
  );
}
