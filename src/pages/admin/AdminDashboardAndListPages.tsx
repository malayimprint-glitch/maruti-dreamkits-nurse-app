import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BriefcaseMedical,
  ClipboardCheck,
  Loader2,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { useAuth } from '@/context/auth-context';
import { apiRequest } from '@/lib/api';

export function AdminDashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [data, setData] = useState<any>(null);
  const [support, setSupport] = useState<any[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [badgeSettings, setBadgeSettings] = useState({ verified_badge_fee_inr: 500, verified_badge_validity_days: 365 });
  const [savingSettings, setSavingSettings] = useState(false);
  const [matchingWeights, setMatchingWeights] = useState({
    experience: 35,
    skill_evidence: 25,
    qualifications: 15,
    location: 10,
    availability: 10,
    performance: 5,
  });
  const [savingWeights, setSavingWeights] = useState(false);
  const [subscriptionPlans, setSubscriptionPlans] = useState<any[]>([]);
  const [savingPlanCode, setSavingPlanCode] = useState<string | null>(null);
  const [rules, setRules] = useState<any[]>([]);
  const [ruleSavingId, setRuleSavingId] = useState<string | number | null>(null);
  const [govNotice, setGovNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Dynamic dashboard date/search/role filters
  const [dateRange, setDateRange] = useState<'all' | '7d' | '30d' | '90d' | 'custom'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditRole, setAuditRole] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (dateRange !== 'all' && dateRange !== 'custom') qs.set('dateRange', dateRange);
      if (dateRange === 'custom') {
        if (fromDate) qs.set('fromDate', fromDate);
        if (toDate) qs.set('toDate', toDate);
      }
      if (auditSearch.trim()) qs.set('q', auditSearch.trim());
      if (auditRole !== 'all') qs.set('auditRole', auditRole);
      const metricsUrl = qs.toString() ? `/api/admin/metrics?${qs.toString()}` : '/api/admin/metrics';

      const [metricsRes, rulesRes] = await Promise.all([
        apiRequest(metricsUrl),
        apiRequest('/api/admin/verification-rules'),
      ]);
      setData(metricsRes);
      if (metricsRes.platformSettings) {
        setBadgeSettings(metricsRes.platformSettings);
      }
      if (metricsRes.matchingWeights) {
        setMatchingWeights(metricsRes.matchingWeights);
      }
      setRules(rulesRes.rules || []);
      if (isAdmin) {
        const [supportRes, plansRes] = await Promise.all([
          apiRequest('/api/admin/support'),
          apiRequest('/api/admin/subscription-plans'),
        ]);
        setSupport(supportRes.tickets || []);
        setSubscriptionPlans(plansRes.plans || []);
      } else {
        setSupport([]);
        setSubscriptionPlans([]);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, dateRange, fromDate, toDate, auditSearch, auditRole]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleReplySupport = async (ticketId: string | number) => {
    const key = String(ticketId);
    const reply = (replyDrafts[key] || '').trim();
    if (!reply) return;
    await apiRequest(`/api/admin/support/${ticketId}/reply`, { method: 'POST', body: { reply } });
    setReplyDrafts((prev) => ({ ...prev, [key]: '' }));
    await load();
  };

  const handleSaveBadgeSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setGovNotice(null);
    try {
      const res = await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: {
          verified_badge_fee_inr: Number(badgeSettings.verified_badge_fee_inr),
          verified_badge_validity_days: Number(badgeSettings.verified_badge_validity_days),
        },
      });
      setBadgeSettings(res.settings);
      setGovNotice({ tone: 'success', text: 'Verified Badge fee & validity configuration updated.' });
    } catch (err: any) {
      setGovNotice({ tone: 'error', text: err?.message || 'Failed to update settings.' });
    } finally {
      setSavingSettings(false);
    }
  };

  const weightsTotal =
    Number(matchingWeights.experience || 0) +
    Number(matchingWeights.skill_evidence || 0) +
    Number(matchingWeights.qualifications || 0) +
    Number(matchingWeights.location || 0) +
    Number(matchingWeights.availability || 0) +
    Number(matchingWeights.performance || 0);

  const handleSaveMatchingWeights = async (e: FormEvent) => {
    e.preventDefault();
    if (weightsTotal !== 100) {
      setGovNotice({ tone: 'error', text: `Matching weights must total exactly 100% (currently ${weightsTotal}%).` });
      return;
    }
    setSavingWeights(true);
    setGovNotice(null);
    try {
      const res = await apiRequest('/api/admin/matching-weights', {
        method: 'PUT',
        body: matchingWeights,
      });
      setMatchingWeights(res.weights);
      setGovNotice({ tone: 'success', text: 'Stage B nurse matching weights updated and logged to audit trail.' });
    } catch (err: any) {
      setGovNotice({ tone: 'error', text: err?.message || 'Failed to update matching weights.' });
    } finally {
      setSavingWeights(false);
    }
  };

  const handleSaveRule = async (rule: any) => {
    setRuleSavingId(rule.id);
    setGovNotice(null);
    try {
      const res = await apiRequest(`/api/admin/verification-rules/${rule.id}`, {
        method: 'PUT',
        body: {
          risk_level: rule.risk_level,
          requires_verified_badge: Boolean(rule.requires_verified_badge),
          min_qualification: rule.min_qualification || '',
          min_experience_years: Number(rule.min_experience_years || 0),
          requires_skill_evidence: Boolean(rule.requires_skill_evidence),
          requires_competency_assessment: Boolean(rule.requires_competency_assessment),
          requires_council_registration: Boolean(rule.requires_council_registration),
          requires_police_verified: Boolean(rule.requires_police_verified),
          notes: rule.notes || '',
        },
      });
      setRules((prev) => prev.map((r) => (r.id === rule.id ? res.rule : r)));
      setGovNotice({ tone: 'success', text: `Updated verification rule for "${rule.display_name}".` });
    } catch (err: any) {
      setGovNotice({ tone: 'error', text: err?.message || 'Could not update rule.' });
    } finally {
      setRuleSavingId(null);
    }
  };

  const handleSaveSubscriptionPlan = async (plan: any) => {
    setSavingPlanCode(plan.code);
    setGovNotice(null);
    try {
      const res = await apiRequest(`/api/admin/subscription-plans/${plan.code}`, {
        method: 'PUT',
        body: {
          name: plan.name,
          monthly_price_inr: Number(plan.monthly_price_inr || 0),
          monthly_application_limit: Number(plan.monthly_application_limit),
          expanded_opportunity_access: Boolean(plan.expanded_opportunity_access),
          priority_alerts: Boolean(plan.priority_alerts),
          description: plan.description || '',
          features: Array.isArray(plan.features) ? plan.features : [],
          is_active: Boolean(plan.is_active ?? true),
        },
      });
      setSubscriptionPlans(res.plans || subscriptionPlans);
      setGovNotice({ tone: 'success', text: `Updated "${plan.name}" marketplace entitlement configuration.` });
    } catch (err: any) {
      setGovNotice({ tone: 'error', text: err?.message || 'Could not update subscription plan.' });
    } finally {
      setSavingPlanCode(null);
    }
  };

  if (loading) {
    return (
      <WorkspaceShell>
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading Operations Desk...
        </div>
      </WorkspaceShell>
    );
  }

  if (error || !data) {
    return (
      <WorkspaceShell>
        <InlineNotice tone="error">{error || 'Unable to load dashboard.'}</InlineNotice>
      </WorkspaceShell>
    );
  }

  const m = data.metrics;
  const kpis = [
    { label: 'Total Registered Nurses', value: m.registeredNurses ?? 0, href: '/admin/applications', accent: 'text-[#172B4D]' },
    { label: dateRange === 'all' ? 'New Registrations (7d)' : `New Registrations (${dateRange})`, value: m.newRegistrations ?? 0, href: '/admin/applications', accent: 'text-[#145DA0]' },
    { label: 'Profiles Under Review', value: m.profilesUnderReview ?? 0, href: '/admin/applications', accent: 'text-[#145DA0]' },
    { label: 'Correction Required', value: m.correctionRequests ?? 0, href: '/admin/applications', accent: 'text-amber-700' },
    { label: 'Approved Nurses', value: m.approvedNurses ?? 0, href: '/admin/applications', accent: 'text-emerald-700' },
    { label: 'Rejected / Suspended', value: m.rejectedOrSuspended ?? 0, href: '/admin/applications', accent: 'text-red-700' },
    { label: 'Documents Pending Review', value: m.documentsPendingReview ?? 0, href: '/admin/applications', accent: 'text-amber-700' },
    { label: 'Police Check Pending', value: m.policePending ?? 0, href: '/admin/applications', accent: 'text-[#1BA39C]' },
    { label: 'Badge Payment Pending', value: m.badgePaymentPending ?? 0, href: '/admin/applications', accent: 'text-amber-700' },
    { label: 'Assessments Scheduled', value: m.assessmentsScheduled ?? 0, href: '/admin/applications', accent: 'text-[#145DA0]' },
    { label: 'Open Care Opportunities', value: m.openCareOpportunities ?? 0, href: '/admin/duties', accent: 'text-[#145DA0]' },
    { label: 'New Applications', value: m.newApplications ?? 0, href: '/admin/duties', accent: 'text-[#1BA39C]' },
    { label: 'Shortlisted Nurses', value: m.shortlistedNurses ?? 0, href: '/admin/duties', accent: 'text-teal-700' },
    { label: 'Pending Duty Offers', value: m.pendingDutyOffers ?? 0, href: '/admin/duties', accent: 'text-[#145DA0]' },
    { label: 'Confirmed Assignments', value: m.confirmedAssignments ?? 0, href: '/admin/duties', accent: 'text-emerald-700' },
    ...(isAdmin
      ? [
          {
            label: 'New Agency Demos',
            value: m.agencyEnquiriesNew ?? 0,
            href: '/admin/enquiries?tab=agency',
            accent: 'text-[#145DA0]',
          },
          {
            label: 'New Family Care Enquiries',
            value: m.familyEnquiriesNew ?? 0,
            href: '/admin/enquiries?tab=family',
            accent: 'text-[#1BA39C]',
          },
        ]
      : []),
  ];

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title={isAdmin ? 'Admin Operations Overview' : 'Clinical Reviewer Overview'}
          subtitle={
            isAdmin
              ? 'Live SQLite metrics across nurse registrations, verification queues, care opportunities, matching shortlists, duty offers, and confirmed assignments.'
              : 'Live nurse verification queue, high-risk care opportunity reviews, clinical screening alerts, and competency assessment pipeline.'
          }
          action={
            <div className="flex items-center gap-2">
              <Link
                href="/admin/applications"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-sm font-semibold text-white hover:bg-[#0F487D]"
              >
                <Users className="h-4 w-4" /> Review Applications
              </Link>
              <Link
                href="/admin/duties"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
              >
                <BriefcaseMedical className="h-4 w-4 text-[#1BA39C]" /> {isAdmin ? 'Match & Duties' : 'Clinical Duty Review'}
              </Link>
            </div>
          }
        />

        {/* Dynamic Date-Range, Search & Role Filter Bar */}
        <SurfaceCard className="p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Time' },
                  { id: '7d', label: 'Last 7d' },
                  { id: '30d', label: 'Last 30d' },
                  { id: '90d', label: 'Last 90d' },
                  { id: 'custom', label: 'Custom Dates' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDateRange(opt.id)}
                  className={`h-8 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                    dateRange === opt.id
                      ? 'bg-[#145DA0] text-white'
                      : 'border border-slate-200 bg-white text-[#4A5D75] hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {dateRange === 'custom' && (
              <div className="flex items-center gap-1.5 text-xs">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="h-8 rounded-lg border border-slate-300 px-2 text-xs"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-8 rounded-lg border border-slate-300 px-2 text-xs"
                />
              </div>
            )}

            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Filter audit activity by action, nurse, actor, or reason..."
                className="h-8 w-full rounded-lg border border-slate-300 pl-8 pr-3 text-xs"
              />
            </div>

            <select
              value={auditRole}
              onChange={(e) => setAuditRole(e.target.value)}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#172B4D]"
            >
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="clinical_reviewer">Clinical Reviewer</option>
              <option value="nurse">Nurse</option>
            </select>
          </div>
        </SurfaceCard>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          {kpis.map((k) => (
            <Link key={k.label} href={k.href}>
              <SurfaceCard className="p-4 transition-colors hover:border-[#145DA0]/40">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k.label}</p>
                <p className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${k.accent}`}>{k.value}</p>
              </SurfaceCard>
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent Audit Activities */}
          <SurfaceCard className="p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#172B4D]">
                <ClipboardCheck className="h-4 w-4 text-[#145DA0]" /> Recent Audit Activity
              </h2>
              <span className="text-xs text-slate-400">
                {(data.recentAuditActivities || []).length} matching record(s)
              </span>
            </div>
            {(data.recentAuditActivities || []).length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No audit records match the active filter.</p>
            ) : (
              <div className="mt-4 max-h-[420px] divide-y divide-slate-100 overflow-y-auto pr-1">
                {(data.recentAuditActivities || []).map((a: any) => (
                  <div key={a.id} className="py-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#172B4D]">{a.action}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {new Date(a.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[#4A5D75]">{a.reason}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Actor: {a.actor_name} ({a.actor_role})
                      {a.target_nurse_name ? ` • Nurse: ${a.target_nurse_name}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>

          {/* Right Panel: Support Inbox (Admin) or Verification Summary (Clinical Reviewer) */}
          {isAdmin ? (
            <SurfaceCard className="p-6 lg:col-span-5">
              <h2 className="text-base font-bold text-[#172B4D]">Nurse Support Inbox</h2>
              {support.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No open support messages from nurses.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {support.slice(0, 6).map((t) => (
                    <div key={t.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#172B4D]">{t.subject}</span>
                        <StatusBadge status={t.status} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {t.nurse_name} • {t.category}
                      </p>
                      <p className="mt-1.5 text-[#4A5D75]">{t.message}</p>
                      {t.admin_reply ? (
                        <p className="mt-2 rounded bg-white p-2 text-[#145DA0]">
                          <strong>Replied:</strong> {t.admin_reply}
                        </p>
                      ) : (
                        <div className="mt-2 flex gap-1.5">
                          <input
                            type="text"
                            value={replyDrafts[t.id] || ''}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                            placeholder="Write reply..."
                            className="h-8 flex-1 rounded border border-slate-300 bg-white px-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => void handleReplySupport(t.id)}
                            className="h-8 rounded bg-[#145DA0] px-2.5 text-xs font-semibold text-white"
                          >
                            Reply
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          ) : (
            <SurfaceCard className="p-6 lg:col-span-5 space-y-4">
              <h2 className="text-base font-bold text-[#172B4D]">Clinical Review Summary</h2>
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <span className="font-semibold text-[#4A5D75]">High-Risk AI Flags</span>
                  <span className="font-mono text-sm font-bold text-red-600">{m.highRiskFlags ?? 0}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <span className="font-semibold text-[#4A5D75]">Practical Slots Booked</span>
                  <span className="font-mono text-sm font-bold text-[#1BA39C]">{m.pendingAssessments ?? 0}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <span className="font-semibold text-[#4A5D75]">Active Verified Badges</span>
                  <span className="font-mono text-sm font-bold text-emerald-700">{m.verifiedBadgeCount ?? 0}</span>
                </div>
              </div>
              <InlineNotice tone="info" title="Clinical Reviewer Permissions">
                You can inspect dossiers, run Gemini OCR, assess per-skill clinical competency, review safety screening, submit formal Clinical Recommendations, record practical badge assessments, and configure risk rules. Final profile approval/rejection, document approval, payment verification, and duty dispatch remain Admin-only.
              </InlineNotice>
            </SurfaceCard>
          )}
        </div>

        {/* Governance: Configurable Badge Settings (Admin-only) & Risk-Based Verification Rules */}
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#172B4D]">
                <Settings2 className="h-4 w-4 text-[#145DA0]" /> Governance: Badge Settings & Risk-Based Verification Rules
              </h2>
              <p className="text-xs text-[#4A5D75]">
                Configure Verified Badge policy and skill/duty risk thresholds. Note: Verified Badge never replaces mandatory clinical competency for high-risk care.
              </p>
            </div>
          </div>

          {govNotice && <InlineNotice tone={govNotice.tone}>{govNotice.text}</InlineNotice>}

          {isAdmin && (
            <form
              onSubmit={(e) => void handleSaveBadgeSettings(e)}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 sm:items-end"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Verified Badge Fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  value={badgeSettings.verified_badge_fee_inr}
                  onChange={(e) =>
                    setBadgeSettings({ ...badgeSettings, verified_badge_fee_inr: Number(e.target.value) })
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Badge Validity Period (Days)</label>
                <input
                  type="number"
                  min={30}
                  max={1825}
                  value={badgeSettings.verified_badge_validity_days}
                  onChange={(e) =>
                    setBadgeSettings({ ...badgeSettings, verified_badge_validity_days: Number(e.target.value) })
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-xs font-semibold text-white hover:bg-[#0F487D]"
              >
                {savingSettings ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save Badge Policy
              </button>
            </form>
          )}

          {/* Stage B Configurable Matching Weights (Admin-only, must sum to 100%) */}
          {isAdmin && (
            <form
              onSubmit={(e) => void handleSaveMatchingWeights(e)}
              className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B4D]">
                    Two-Stage Matching Engine — Stage B Advisory Ranking Weights
                  </h3>
                  <p className="mt-0.5 text-xs text-[#4A5D75]">
                    Only nurses passing Stage A hard eligibility gates are ranked. Weights must sum to 100% (Defaults: 35 / 25 / 15 / 10 / 10 / 5).
                  </p>
                </div>
                <span
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-bold ${
                    weightsTotal === 100 ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
                  }`}
                >
                  Total: {weightsTotal}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {(
                  [
                    { key: 'experience', label: 'Experience (%)' },
                    { key: 'skill_evidence', label: 'Skill Evidence (%)' },
                    { key: 'qualifications', label: 'Qualifications (%)' },
                    { key: 'location', label: 'Location (%)' },
                    { key: 'availability', label: 'Availability (%)' },
                    { key: 'performance', label: 'Performance (%)' },
                  ] as const
                ).map((item) => (
                  <div key={item.key}>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">{item.label}</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={(matchingWeights as any)[item.key]}
                      onChange={(e) =>
                        setMatchingWeights((prev) => ({ ...prev, [item.key]: Number(e.target.value) }))
                      }
                      className="h-8 w-full rounded border border-slate-300 bg-white px-2 font-mono text-xs"
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMatchingWeights({
                      experience: 35,
                      skill_evidence: 25,
                      qualifications: 15,
                      location: 10,
                      availability: 10,
                      performance: 5,
                    })
                  }
                  className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Reset Defaults
                </button>
                <button
                  type="submit"
                  disabled={savingWeights || weightsTotal !== 100}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#145DA0] px-3.5 text-xs font-semibold text-white hover:bg-[#0F487D] disabled:opacity-60"
                >
                  {savingWeights ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save Ranking Weights
                </button>
              </div>
            </form>
          )}

          {isAdmin && subscriptionPlans.length > 0 && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B4D]">
                  Marketplace Subscription Tiers (Configurable • No Payment Collection)
                </h3>
                <p className="mt-0.5 text-xs text-[#4A5D75]">
                  Configure monthly IST application limits for Nurse Free and Nurse Pro (-1 = Unlimited). Subscriptions never guarantee duty assignment and never bypass clinical verification.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {subscriptionPlans.map((plan) => (
                  <div key={plan.code} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#172B4D]">{plan.name}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-slate-600">
                        {plan.code}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Monthly Price (₹, Incl. 18% GST · SAC 998314)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={plan.monthly_price_inr}
                          onChange={(e) =>
                            setSubscriptionPlans((prev) =>
                              prev.map((p) =>
                                p.code === plan.code ? { ...p, monthly_price_inr: Number(e.target.value) } : p
                              )
                            )
                          }
                          className="h-8 w-full rounded border border-slate-300 px-2 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Monthly Apps Limit (-1 = Unlimited)
                        </label>
                        <input
                          type="number"
                          min={-1}
                          max={500}
                          value={plan.monthly_application_limit}
                          onChange={(e) =>
                            setSubscriptionPlans((prev) =>
                              prev.map((p) =>
                                p.code === plan.code ? { ...p, monthly_application_limit: Number(e.target.value) } : p
                              )
                            )
                          }
                          className="h-8 w-full rounded border border-slate-300 px-2 font-mono text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-700">
                          <input
                            type="checkbox"
                            checked={Boolean(plan.expanded_opportunity_access)}
                            onChange={(e) =>
                              setSubscriptionPlans((prev) =>
                                prev.map((p) =>
                                  p.code === plan.code
                                    ? { ...p, expanded_opportunity_access: e.target.checked ? 1 : 0 }
                                    : p
                                )
                              )
                            }
                          />
                          Expanded Access
                        </label>
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-700">
                          <input
                            type="checkbox"
                            checked={Boolean(plan.priority_alerts)}
                            onChange={(e) =>
                              setSubscriptionPlans((prev) =>
                                prev.map((p) =>
                                  p.code === plan.code ? { ...p, priority_alerts: e.target.checked ? 1 : 0 } : p
                                )
                              )
                            }
                          />
                          Priority Alerts
                        </label>
                      </div>
                      <button
                        type="button"
                        disabled={savingPlanCode === plan.code}
                        onClick={() => void handleSaveSubscriptionPlan(plan)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#145DA0] px-3 text-[11px] font-semibold text-white hover:bg-[#0F487D]"
                      >
                        {savingPlanCode === plan.code ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                        Save Plan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <details className="rounded-xl border border-slate-200 bg-white">
            <summary className="cursor-pointer px-4 py-3 text-xs font-bold text-[#172B4D]">
              Risk-Based Verification Matrix ({rules.length} configurable skills & duty categories)
            </summary>
            <div className="overflow-x-auto border-t border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <th className="px-3 py-2.5">Skill / Duty Category</th>
                    <th className="px-3 py-2.5">Risk Level</th>
                    <th className="px-3 py-2.5">Min Exp (Yrs)</th>
                    <th className="px-3 py-2.5">Evidence</th>
                    <th className="px-3 py-2.5">Competency</th>
                    <th className="px-3 py-2.5">Police</th>
                    <th className="px-3 py-2.5">Badge</th>
                    <th className="px-3 py-2.5 text-right">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rules.map((r) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2 font-semibold text-[#172B4D]">
                        {r.display_name}
                        <span className="ml-1.5 text-[10px] font-normal uppercase text-slate-400">({r.entity_type})</span>
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={r.risk_level}
                          onChange={(e) =>
                            setRules((prev) =>
                              prev.map((x) => (x.id === r.id ? { ...x, risk_level: e.target.value } : x))
                            )
                          }
                          className="h-7 rounded border border-slate-300 bg-white px-1.5 text-xs"
                        >
                          <option value="Low">Low</option>
                          <option value="Medium">Medium</option>
                          <option value="High">High</option>
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={30}
                          step={0.5}
                          value={r.min_experience_years ?? 0}
                          onChange={(e) =>
                            setRules((prev) =>
                              prev.map((x) => (x.id === r.id ? { ...x, min_experience_years: Number(e.target.value) } : x))
                            )
                          }
                          className="h-7 w-16 rounded border border-slate-300 px-1.5 font-mono text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={Boolean(r.requires_skill_evidence)}
                          onChange={(e) =>
                            setRules((prev) =>
                              prev.map((x) => (x.id === r.id ? { ...x, requires_skill_evidence: e.target.checked ? 1 : 0 } : x))
                            )
                          }
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={Boolean(r.requires_competency_assessment)}
                          onChange={(e) =>
                            setRules((prev) =>
                              prev.map((x) =>
                                x.id === r.id ? { ...x, requires_competency_assessment: e.target.checked ? 1 : 0 } : x
                              )
                            )
                          }
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={Boolean(r.requires_police_verified)}
                          onChange={(e) =>
                            setRules((prev) =>
                              prev.map((x) => (x.id === r.id ? { ...x, requires_police_verified: e.target.checked ? 1 : 0 } : x))
                            )
                          }
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={Boolean(r.requires_verified_badge)}
                          onChange={(e) =>
                            setRules((prev) =>
                              prev.map((x) => (x.id === r.id ? { ...x, requires_verified_badge: e.target.checked ? 1 : 0 } : x))
                            )
                          }
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          disabled={ruleSavingId === r.id}
                          onClick={() => void handleSaveRule(r)}
                          className="inline-flex h-7 items-center gap-1 rounded bg-[#145DA0] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0F487D]"
                        >
                          {ruleSavingId === r.id ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Save'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </SurfaceCard>
      </div>
    </WorkspaceShell>
  );
}

export function AdminApplicationsPage() {
  const [apps, setApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [risk, setRisk] = useState('All');
  const [badge, setBadge] = useState('All');

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (status !== 'All') params.set('status', status);
    if (risk !== 'All') params.set('risk', risk);
    if (badge !== 'All') params.set('badge', badge);
    try {
      const res = await apiRequest(`/api/admin/applications?${params.toString()}`);
      setApps(res.applications || []);
    } finally {
      setLoading(false);
    }
  }, [search, status, risk, badge]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(t);
  }, [load]);

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Nurse Applications Directory"
          subtitle="Search, filter, and open any nurse dossier for human document review, police clearance, AI advisory check, and ₹500 badge assessment."
        />

        {/* Filters */}
        <SurfaceCard className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, ID, city, reg no..."
                className="h-10 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm"
              />
            </div>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="All">All Profile Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Incomplete">Incomplete</option>
              <option value="Submitted">Submitted</option>
              <option value="Under Review">Under Review</option>
              <option value="Correction Required">Correction Required</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Suspended">Suspended</option>
            </select>

            <select
              value={risk}
              onChange={(e) => setRisk(e.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="All">All AI Risk Levels</option>
              <option value="High">High Risk Flags</option>
              <option value="Medium">Medium Risk</option>
              <option value="Low">Low Risk</option>
              <option value="Pending">Screening Pending</option>
            </select>

            <select
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="All">All Badge States</option>
              <option value="Not Available">Not Available</option>
              <option value="Available">Available</option>
              <option value="Payment Pending">Payment Pending</option>
              <option value="Assessment Booking Required">Assessment Booking Required</option>
              <option value="Assessment Scheduled">Assessment Scheduled</option>
              <option value="Under Assessment">Under Assessment</option>
              <option value="Verified">Verified</option>
              <option value="Not Approved">Not Approved</option>
              <option value="Expired">Expired</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>
        </SurfaceCard>

        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading applications...
          </div>
        ) : apps.length === 0 ? (
          <SurfaceCard className="p-10 text-center text-sm text-slate-500">
            No nurse applications match the current filters.
          </SurfaceCard>
        ) : (
          <>
            {/* Desktop Table */}
            <SurfaceCard className="hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3">Nurse / Application ID</th>
                      <th className="px-4 py-3">Qualification & City</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Police</th>
                      <th className="px-4 py-3">AI Advisory</th>
                      <th className="px-4 py-3">₹500 Badge</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {apps.map((a) => (
                      <tr key={a.user_id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-[#172B4D]">{a.full_name}</p>
                          <p className="font-mono text-xs text-slate-500">{a.application_id}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#172B4D]">{a.qualification || '—'}</p>
                          <p className="text-xs text-slate-500">
                            {a.city || 'No city'} • {a.experience_years || 0} yrs
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={a.application_status} />
                            {a.verification_status && (
                              <span className="text-[11px] font-medium text-slate-500">
                                Verification: {a.verification_status}
                              </span>
                            )}
                            {Boolean(a.re_review_required) && (
                              <span className="text-[11px] font-semibold text-amber-700">Re-Review Needed</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={a.police_status || 'Not Started'} />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#172B4D] tabular-nums">
                              {a.knowledge_score != null ? `${a.knowledge_score}%` : '—'}
                            </span>
                            {a.risk_level && <StatusBadge status={a.risk_level} />}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={a.badge_status || 'Not Available'} />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link
                            href={`/admin/applications/${a.user_id}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#145DA0] px-3 text-xs font-semibold text-white hover:bg-[#0F487D]"
                          >
                            Review <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {apps.map((a) => (
                <SurfaceCard key={a.user_id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#172B4D]">{a.full_name}</p>
                      <p className="font-mono text-xs text-slate-500">{a.application_id}</p>
                    </div>
                    <StatusBadge status={a.application_status} />
                  </div>
                  <p className="mt-2 text-xs text-[#4A5D75]">
                    {a.qualification || '—'} • {a.city || '—'} • {a.experience_years || 0} yrs
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <ShieldCheck className="h-3.5 w-3.5" /> {a.police_status || 'Not Started'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <Award className="h-3.5 w-3.5" /> {a.badge_status || 'Not Applied'}
                    </span>
                    {a.risk_level === 'High' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5" /> High Risk Flag
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/admin/applications/${a.user_id}`}
                    className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#145DA0] text-xs font-semibold text-white"
                  >
                    Open Full Dossier <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </SurfaceCard>
              ))}
            </div>
          </>
        )}
      </div>
    </WorkspaceShell>
  );
}
