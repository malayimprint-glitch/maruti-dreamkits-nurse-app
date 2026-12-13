import { type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  GraduationCap,
  Info,
  Loader2,
  MapPin,
  Megaphone,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, ModalSheet, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { useLanguage } from '@/context/language-context';
import { apiRequest } from '@/lib/api';

const AVAILABILITY_OPTIONS = [
  {
    value: 'Available for Work',
    title: 'Available for Work',
    desc: 'Ready for Admin to share suitable home-care opportunities.',
    accent: 'border-emerald-300 bg-emerald-50/70 text-emerald-900',
  },
  {
    value: 'Currently Working',
    title: 'Currently Working',
    desc: 'On an active assignment or job right now.',
    accent: 'border-[#B8D4C2] bg-[#E4F1E7]/70 text-[#214C38]',
  },
  {
    value: 'Available from Future Date',
    title: 'Available from Future Date',
    desc: 'Set your earliest joining date below.',
    accent: 'border-amber-300 bg-amber-50/70 text-amber-900',
  },
  {
    value: 'Temporarily Unavailable',
    title: 'Temporarily Unavailable',
    desc: 'Paused for personal leave or break — do not offer duties now.',
    accent: 'border-slate-300 bg-slate-50 text-slate-800',
  },
] as const;

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

// =============================================================================
// 1. NURSE AVAILABILITY MANAGER
// =============================================================================
export function NurseAvailabilityPage() {
  const { tr } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [status, setStatus] = useState('Temporarily Unavailable');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [localitiesText, setLocalitiesText] = useState('');
  const [travelArea, setTravelArea] = useState('');
  const [travelRadius, setTravelRadius] = useState(10);
  const [shiftTiming, setShiftTiming] = useState<'Day' | 'Night' | 'Both'>('Day');
  const [dutyHours, setDutyHours] = useState<'12-Hour' | '24-Hour' | 'Both'>('12-Hour');
  const [workArrangement, setWorkArrangement] = useState<'Visiting' | 'Live-In' | 'Both'>('Both');
  const [engagementTerm, setEngagementTerm] = useState<'Short-Term' | 'Long-Term' | 'Both'>('Both');
  const [preferredDays, setPreferredDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  const [earliestDate, setEarliestDate] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/nurse/availability');
      const a = res.availability;
      setStatus(a.availability_status || 'Temporarily Unavailable');
      setUpdatedAt(a.availability_updated_at || null);
      setLocalitiesText((a.preferred_localities || []).join(', '));
      setTravelArea(a.preferred_travel_area || '');
      setTravelRadius(Number(a.travel_radius_km || 10));
      setShiftTiming(a.shift_timing_pref || 'Day');
      setDutyHours(a.duty_hours_pref || '12-Hour');
      setWorkArrangement(a.work_arrangement_pref || 'Both');
      setEngagementTerm(a.engagement_term_pref || 'Both');
      setPreferredDays(a.preferred_days?.length ? a.preferred_days : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
      setEarliestDate(a.earliest_joining_date || '');
    } catch (err: any) {
      setError(err?.message || 'Unable to load availability settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleDay = (day: string) => {
    setPreferredDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const localities = localitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiRequest('/api/nurse/availability', {
        method: 'PUT',
        body: {
          availability_status: status,
          preferred_localities: localities,
          preferred_travel_area: travelArea,
          travel_radius_km: Number(travelRadius || 10),
          shift_timing_pref: shiftTiming,
          duty_hours_pref: dutyHours,
          work_arrangement_pref: workArrangement,
          engagement_term_pref: engagementTerm,
          preferred_days: preferredDays,
          earliest_joining_date: earliestDate,
        },
      });
      setUpdatedAt(res.availability_updated_at);
      setNotice(res.message || 'Availability updated.');
    } catch (err: any) {
      setError(err?.message || 'Could not update availability.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <SectionHeader
          title={tr('My Availability Manager', 'मेरी उपलब्धता प्रबंधन')}
          subtitle={tr(
            'Keep your work availability current so Maruti Dreamkits Admin only contacts you for duties that match your schedule.',
            'अपनी कार्य उपलब्धता अपडेट रखें ताकि एडमिन टीम केवल आपके समय के अनुसार ही ड्यूटी साझा करे।'
          )}
          action={<StatusBadge status={status} />}
        />

        <InlineNotice tone="info" title="Availability Is Separate from Profile Approval">
          Profile approval never assumes you are automatically free for work. Update your status whenever your shift schedule changes.
          {updatedAt ? (
            <span className="mt-1 block font-semibold text-[#214C38]">
              Last updated: {new Date(updatedAt).toLocaleString()}
            </span>
          ) : (
            <span className="mt-1 block font-semibold text-amber-800">Not updated yet — confirm your current status below.</span>
          )}
        </InlineNotice>

        {error && <InlineNotice tone="error">{error}</InlineNotice>}
        {notice && <InlineNotice tone="success">{notice}</InlineNotice>}

        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#4A5A52]">
            <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" /> Loading availability...
          </div>
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
            <SurfaceCard className="p-5">
              <h2 className="text-sm font-bold text-[#29332D]">1. Current Availability Status</h2>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {AVAILABILITY_OPTIONS.map((opt) => {
                  const selected = status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStatus(opt.value)}
                      className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                        selected
                          ? `${opt.accent} ring-2 ring-[#214C38]/25`
                          : 'border-[#DCE8DF] bg-white hover:bg-[#F8F7F1]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{opt.title}</span>
                        {selected && <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#214C38]" />}
                      </div>
                      <p className="mt-1 text-xs opacity-85">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-4 p-5">
              <h2 className="text-sm font-bold text-[#29332D]">2. Location & Travel Preferences</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#29332D]">
                    Preferred Localities (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={localitiesText}
                    onChange={(e) => setLocalitiesText(e.target.value)}
                    placeholder="e.g. Kothrud, Baner, Aundh"
                    className="h-11 w-full rounded-xl border border-[#DCE6DE] bg-white px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#29332D]">
                    Preferred Travel Area / Zone
                  </label>
                  <input
                    type="text"
                    value={travelArea}
                    onChange={(e) => setTravelArea(e.target.value)}
                    placeholder="e.g. West Pune, Central Mumbai"
                    className="h-11 w-full rounded-xl border border-[#DCE6DE] bg-white px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#29332D]">
                    Comfortable Travel Radius (km)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={travelRadius}
                    onChange={(e) => setTravelRadius(Number(e.target.value))}
                    className="h-11 w-full rounded-xl border border-[#DCE6DE] bg-white px-3.5 font-mono text-sm focus:border-[#214C38] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#29332D]">
                    Earliest Joining Date {status === 'Available from Future Date' ? '*' : '(Optional)'}
                  </label>
                  <input
                    type="date"
                    required={status === 'Available from Future Date'}
                    value={earliestDate}
                    onChange={(e) => setEarliestDate(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#DCE6DE] bg-white px-3.5 text-sm focus:border-[#214C38] focus:outline-none"
                  />
                </div>
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-4 p-5">
              <h2 className="text-sm font-bold text-[#29332D]">3. Shift, Duty Hours & Work Style</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#29332D]">Day or Night Shift</label>
                  <select
                    value={shiftTiming}
                    onChange={(e) => setShiftTiming(e.target.value as any)}
                    className="h-11 w-full rounded-xl border border-[#DCE6DE] bg-white px-3 text-sm focus:border-[#214C38] focus:outline-none"
                  >
                    <option value="Day">Day Shift</option>
                    <option value="Night">Night Shift</option>
                    <option value="Both">Both Day & Night</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#29332D]">12-Hour or 24-Hour Duty</label>
                  <select
                    value={dutyHours}
                    onChange={(e) => setDutyHours(e.target.value as any)}
                    className="h-11 w-full rounded-xl border border-[#DCE6DE] bg-white px-3 text-sm focus:border-[#214C38] focus:outline-none"
                  >
                    <option value="12-Hour">12-Hour Duty</option>
                    <option value="24-Hour">24-Hour Duty</option>
                    <option value="Both">Both 12-Hour & 24-Hour</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#29332D]">Visiting or Live-In</label>
                  <select
                    value={workArrangement}
                    onChange={(e) => setWorkArrangement(e.target.value as any)}
                    className="h-11 w-full rounded-xl border border-[#DCE6DE] bg-white px-3 text-sm focus:border-[#214C38] focus:outline-none"
                  >
                    <option value="Visiting">Visiting Nurse</option>
                    <option value="Live-In">Live-In Care</option>
                    <option value="Both">Both Visiting & Live-In</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#29332D]">Short-Term or Long-Term</label>
                  <select
                    value={engagementTerm}
                    onChange={(e) => setEngagementTerm(e.target.value as any)}
                    className="h-11 w-full rounded-xl border border-[#DCE6DE] bg-white px-3 text-sm focus:border-[#214C38] focus:outline-none"
                  >
                    <option value="Short-Term">Short-Term (Days / Weeks)</option>
                    <option value="Long-Term">Long-Term (Monthly+)</option>
                    <option value="Both">Both Short & Long-Term</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#29332D]">Preferred Working Days</label>
                <div className="flex flex-wrap gap-2">
                  {DAYS.map((day) => {
                    const active = preferredDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`h-9 min-w-[52px] rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#214C38] bg-[#214C38] text-white'
                            : 'border-[#DCE6DE] bg-white text-[#4A5A52] hover:bg-[#F8F7F1]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end border-t border-[#EDF2EE] pt-4">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#214C38] px-6 text-sm font-bold text-white hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {saving ? 'Saving...' : tr('Save Availability', 'उपलब्धता सहेजें')}
                </button>
              </div>
            </SurfaceCard>
          </form>
        )}
      </div>
    </WorkspaceShell>
  );
}

// =============================================================================
// 2. DREAMCARE REWARDS
// =============================================================================
export function NurseRewardsPage() {
  const { tr } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTerms, setShowTerms] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest('/api/nurse/rewards');
        setData(res);
      } catch (err: any) {
        setError(err?.message || 'Could not load DreamCare Rewards.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <SectionHeader
          title={tr('DreamCare Rewards', 'ड्रीमकेयर रिवॉर्ड्स')}
          subtitle={tr(
            'Recognising professional participation, reliability, learning growth, and verified contributions across our bi-monthly reward cycle.',
            'विश्वसनीयता, सीखने की उपलब्धियों और सत्यापित योगदान के लिए मारुति ड्रीमकिट्स रिवॉर्ड्स कार्यक्रम।'
          )}
          action={
            <button
              type="button"
              onClick={() => setShowTerms(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE6DE] bg-white px-3 text-xs font-bold text-[#214C38] hover:bg-[#E4F1E7] cursor-pointer"
            >
              <Info className="h-3.5 w-3.5" /> Terms & Governance
            </button>
          }
        />

        {error && <InlineNotice tone="error">{error}</InlineNotice>}

        {loading || !data ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#4A5A52]">
            <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" /> Loading DreamCare Rewards...
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <SurfaceCard className="border-[#214C38]/20 bg-[#214C38] p-4 text-white">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#C5DEC9]">Approved Points</p>
                <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums">{data.summary.approvedPoints}</p>
                <p className="mt-0.5 text-[11px] text-[#E4F1E7]">Admin-verified recognition</p>
              </SurfaceCard>
              <SurfaceCard className="p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A6C62]">Pending Review</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-amber-700 tabular-nums">
                  {data.summary.pendingPoints}
                </p>
                <p className="mt-0.5 text-[11px] text-[#5A6C62]">Awaiting Admin check</p>
              </SurfaceCard>
              <SurfaceCard className="p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A6C62]">Active Bi-Monthly Cycle</p>
                <p className="mt-1 text-sm font-bold text-[#29332D]">{data.activeCycle?.title || 'Cycle Open'}</p>
                <p className="mt-0.5 font-mono text-[11px] text-[#4A5A52]">
                  {data.activeCycle ? `${data.activeCycle.start_date} → ${data.activeCycle.end_date}` : 'Admin managed'}
                </p>
              </SurfaceCard>
              <SurfaceCard className="p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A6C62]">Fulfilled Recognitions</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-[#214C38] tabular-nums">
                  {data.summary.fulfilledCount}
                </p>
                <p className="mt-0.5 text-[11px] text-[#5A6C62]">Recorded by Admin</p>
              </SurfaceCard>
            </div>

            {/* Configurable Categories */}
            <SurfaceCard className="p-5">
              <h2 className="text-sm font-bold text-[#29332D]">How You Earn Recognition (Configurable Rules)</h2>
              <p className="mt-1 text-xs text-[#4A5A52]">
                All points require Admin verification. Cash payouts are never auto-promised, and high application volume or unsafe conduct is never rewarded.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {(data.rules || []).map((rule: any) => (
                  <div key={rule.id} className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-[#29332D]">{rule.title}</p>
                      <span className="shrink-0 rounded-lg bg-[#E4F1E7] px-2 py-0.5 font-mono text-xs font-bold text-[#214C38]">
                        +{rule.default_points} pts
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#4A5A52]">{rule.description}</p>
                  </div>
                ))}
              </div>
            </SurfaceCard>

            {/* Points & Reward Ledger */}
            <SurfaceCard className="p-5">
              <h2 className="text-sm font-bold text-[#29332D]">My Points & Reward Ledger</h2>
              {(data.ledger || []).length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-[#D4E2D7] p-6 text-center text-xs text-[#5A6C62]">
                  No reward entries yet. Complete Learning Centre modules, verified referrals, or confirmed assignments to build your ledger.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[#EDF2EE]">
                  {data.ledger.map((item: any) => (
                    <div key={item.id} className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#E4F1E7] px-2 py-0.5 text-[11px] font-bold text-[#214C38]">
                            {item.category}
                          </span>
                          {item.activity_ref && (
                            <span className="font-mono text-[11px] text-[#5A6C62]">{item.activity_ref}</span>
                          )}
                          <StatusBadge status={item.approval_status} />
                          {item.fulfilment_status === 'Fulfilled' && <StatusBadge status="Fulfilled" />}
                        </div>
                        <p className="text-sm font-bold text-[#29332D]">{item.title}</p>
                        {item.admin_remarks && (
                          <p className="text-xs text-[#4A5A52]">Admin note: {item.admin_remarks}</p>
                        )}
                        <p className="text-[11px] text-[#5A6C62]">
                          {new Date(item.created_at).toLocaleDateString()} {item.cycle_title ? `• ${item.cycle_title}` : ''}
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="font-mono text-lg font-extrabold text-[#214C38] tabular-nums">+{item.points} pts</p>
                        {item.reward_value_note && (
                          <p className="text-[11px] text-[#5A6C62]">{item.reward_value_note}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          </>
        )}

        <ModalSheet
          open={showTerms}
          onClose={() => setShowTerms(false)}
          title="DreamCare Rewards Governance & Terms"
          subtitle="Transparent recognition rules for the Maruti Dreamkits Nurse Network."
        >
          <div className="space-y-3 text-xs leading-relaxed text-[#4A5A52]">
            <p>{data?.activeCycle?.redemption_terms || 'All reward entries require Admin review and approval.'}</p>
            <p>
              • Rewards recognise verified assignment completions, learning achievements, approved peer referrals, and verified service feedback.
            </p>
            <p>
              • Reward values, bi-monthly cycle schedules, and fulfilment methods are configurable by Maruti Dreamkits Admin and do not represent guaranteed cash payouts.
            </p>
          </div>
        </ModalSheet>
      </div>
    </WorkspaceShell>
  );
}

// =============================================================================
// 3. NURSE REFERRAL PROGRAMME
// =============================================================================
export function NurseReferralsPage() {
  const { tr } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest('/api/nurse/referrals');
        setData(res);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const referralUrl =
    data?.referralCode && typeof window !== 'undefined'
      ? `${window.location.origin}/register?ref=${encodeURIComponent(data.referralCode)}`
      : '';

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <SectionHeader
          title={tr('Nurse Referral Programme', 'नर्स रेफ़रल प्रोग्राम')}
          subtitle={tr(
            'Invite trusted fellow nurses to join Maruti Dreamkits. Admin verifies every referral before issuing DreamCare Rewards.',
            'विश्वसनीय सहकर्मी नर्सों को मारुति ड्रीमकिट्स में आमंत्रित करें। एडमिन समीक्षा के बाद रिवॉर्ड जारी होता है।'
          )}
        />

        {loading || !data ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#4A5A52]">
            <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" /> Loading referrals...
          </div>
        ) : (
          <>
            {data.isApproved && data.referralCode ? (
              <SurfaceCard className="border-[#214C38]/25 bg-gradient-to-r from-[#E4F1E7] to-[#F8F7F1] p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#214C38]">
                      Your Unique Approved Nurse Referral Code
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold tracking-wide text-[#214C38]">
                      {data.referralCode}
                    </p>
                    <p className="mt-1 text-xs text-[#4A5A52] break-all">{referralUrl}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copyText(data.referralCode, 'code')}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#214C38]/25 bg-white px-4 text-xs font-bold text-[#214C38] hover:bg-[#F8F7F1] cursor-pointer"
                    >
                      {copied === 'code' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copied === 'code' ? 'Code Copied' : 'Copy Code'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText(referralUrl, 'link')}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-bold text-white hover:bg-[#193B2B] cursor-pointer"
                    >
                      {copied === 'link' ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                      {copied === 'link' ? 'Link Copied' : 'Copy Referral Link'}
                    </button>
                  </div>
                </div>
              </SurfaceCard>
            ) : (
              <InlineNotice tone="info" title="Referral Code Unlocks Upon Profile Approval">
                Once Maruti Dreamkits Admin approves your nurse profile, your unique referral code and link will appear here automatically.
              </InlineNotice>
            )}

            <InlineNotice tone="warning" title="Fair Referral Governance">
              Self-referrals and duplicate referral claims are automatically blocked. Referred nurses must complete their own profile and pass Maruti Dreamkits Admin approval before eligibility is reviewed.
            </InlineNotice>

            <SurfaceCard className="p-5">
              <h2 className="text-sm font-bold text-[#29332D]">My Tracked Referrals ({data.referrals.length})</h2>
              {data.referrals.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-[#D4E2D7] p-6 text-center text-xs text-[#5A6C62]">
                  No colleague registrations tracked yet. Share your link with qualified nurses to begin.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[#EDF2EE]">
                  {data.referrals.map((ref: any) => (
                    <div key={ref.id} className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-sm font-bold text-[#29332D]">
                          {ref.referred_name} {ref.referred_city ? `• ${ref.referred_city}` : ''}
                        </p>
                        <p className="mt-0.5 text-xs text-[#4A5A52]">
                          Registered {new Date(ref.registered_at).toLocaleDateString()} • Profile {ref.profile_completion_percent}% complete
                        </p>
                        {ref.admin_remarks && <p className="mt-1 text-xs text-[#5A6C62]">Admin: {ref.admin_remarks}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={ref.approval_status} />
                        <StatusBadge status={ref.eligibility_status} />
                        <StatusBadge status={ref.reward_status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          </>
        )}
      </div>
    </WorkspaceShell>
  );
}

// =============================================================================
// 4. NURSE LEARNING CENTRE
// =============================================================================
export function NurseLearningPage() {
  const { tr } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeModule, setActiveModule] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/nurse/learning');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openModule = (mod: any) => {
    setActiveModule(mod);
    setAnswers({});
    setResult(null);
  };

  const handleSubmitQuiz = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeModule) return;
    setSubmitting(true);
    try {
      const res = await apiRequest(`/api/nurse/learning/${activeModule.id}/complete`, {
        method: 'POST',
        body: { answers },
      });
      setResult(res);
      await load();
    } catch (err: any) {
      setResult({ ok: false, message: err?.message || 'Could not submit assessment.' });
    } finally {
      setSubmitting(false);
    }
  };

  const categories = ['All', ...Array.from(new Set((data?.modules || []).map((m: any) => m.category)))];
  const visibleModules =
    selectedCategory === 'All'
      ? data?.modules || []
      : (data?.modules || []).filter((m: any) => m.category === selectedCategory);

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <SectionHeader
          title={tr('Nurse Learning Centre', 'नर्स लर्निंग सेंटर')}
          subtitle={tr(
            'Short, practical homecare modules with quick self-assessments to strengthen safety, documentation, and patient privacy.',
            'होमकेयर सुरक्षा, संक्रमण रोकथाम, दस्तावेज़ीकरण और गोपनीयता के लिए छोटे व्यावहारिक मॉड्यूल।'
          )}
          action={
            data?.summary ? (
              <span className="rounded-xl bg-[#E4F1E7] px-3 py-1.5 font-mono text-xs font-bold text-[#214C38]">
                {data.summary.completedCount}/{data.summary.totalModules} Completed
              </span>
            ) : null
          }
        />

        <InlineNotice tone="info" title="Professional Learning vs. Clinical Competency Certification">
          Completing Learning Centre modules records educational progress and may qualify for DreamCare Rewards review. It is separate from formal clinical competency certification, Nursing Council registration, or Verified Badge assessment.
        </InlineNotice>

        {(data?.announcements || []).length > 0 && (
          <SurfaceCard className="border-[#D4E2D7] bg-[#F2F7F3] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#214C38]">
              <Megaphone className="h-4 w-4" /> Latest Learning Announcements
            </div>
            <div className="mt-2 space-y-2">
              {data.announcements.map((a: any) => (
                <div key={a.id} className="rounded-xl bg-white p-3 text-xs">
                  <p className="font-bold text-[#29332D]">{a.title}</p>
                  <p className="mt-0.5 text-[#4A5A52]">{a.message}</p>
                </div>
              ))}
            </div>
          </SurfaceCard>
        )}

        {/* Category Filter */}
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat: any) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`h-8 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'border-[#214C38] bg-[#214C38] text-white'
                  : 'border-[#DCE8DF] bg-white text-[#4A5A52] hover:bg-[#F8F7F1]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#4A5A52]">
            <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" /> Loading learning modules...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {visibleModules.map((mod: any) => {
              const passed = Boolean(mod.completion?.passed);
              return (
                <SurfaceCard key={mod.id} className="flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-[#E4F1E7] px-2.5 py-0.5 text-[11px] font-bold text-[#214C38]">
                        {mod.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A6C62]">
                        <Clock className="h-3.5 w-3.5" /> {mod.duration_mins} min
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-[#29332D]">{mod.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#4A5A52]">{mod.summary}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3.5">
                    {passed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" /> Completed ({mod.completion.score_percent}%)
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-[#214C38]">
                        +{mod.points_eligible} pts review eligible
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openModule(mod)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-bold text-white hover:bg-[#193B2B] cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      {passed ? 'Review Module' : 'Start Module'}
                    </button>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        )}

        <ModalSheet
          open={Boolean(activeModule)}
          onClose={() => setActiveModule(null)}
          title={activeModule?.title || 'Learning Module'}
          subtitle={activeModule ? `${activeModule.category} • ${activeModule.duration_mins} min read + quick check` : ''}
        >
          {activeModule && (
            <div className="space-y-4 text-xs">
              <div className="space-y-3">
                {(activeModule.content_sections || []).map((sec: any, idx: number) => (
                  <div key={idx} className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3.5">
                    <p className="font-bold text-[#29332D]">{sec.heading}</p>
                    <p className="mt-1 leading-relaxed text-[#4A5A52]">{sec.body}</p>
                  </div>
                ))}
              </div>

              {result && (
                <InlineNotice tone={result.passed ? 'success' : 'warning'} title={result.passed ? 'Module Completed' : 'Try Again'}>
                  {result.message}
                </InlineNotice>
              )}

              <form onSubmit={(e) => void handleSubmitQuiz(e)} className="space-y-3 border-t border-[#EDF2EE] pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#214C38]">
                  Quick Knowledge Check (Pass: {activeModule.pass_score || 70}%)
                </p>
                {(activeModule.quiz_questions || []).map((q: any, qIdx: number) => (
                  <div key={qIdx} className="space-y-2 rounded-xl border border-[#DCE8DF] bg-white p-3.5">
                    <p className="font-bold text-[#29332D]">
                      {qIdx + 1}. {q.q}
                    </p>
                    <div className="space-y-1.5">
                      {(q.options || []).map((opt: string, optIdx: number) => (
                        <label
                          key={optIdx}
                          className={`flex items-start gap-2 rounded-lg border p-2 cursor-pointer ${
                            answers[String(qIdx)] === optIdx
                              ? 'border-[#214C38] bg-[#E4F1E7]/50'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${qIdx}`}
                            required
                            checked={answers[String(qIdx)] === optIdx}
                            onChange={() => setAnswers((prev) => ({ ...prev, [String(qIdx)]: optIdx }))}
                            className="mt-0.5 accent-[#214C38]"
                          />
                          <span className="text-[#29332D]">{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#214C38] px-5 text-xs font-bold text-white hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Submit Short Assessment
                  </button>
                </div>
              </form>
            </div>
          )}
        </ModalSheet>
      </div>
    </WorkspaceShell>
  );
}
