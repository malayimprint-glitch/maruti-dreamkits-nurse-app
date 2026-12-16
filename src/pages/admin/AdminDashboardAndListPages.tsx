import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import {
  AlertTriangle,
  ArrowRight,
  BriefcaseMedical,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  MapPin,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Stethoscope,
  Users,
  XCircle,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, ModalSheet, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { OralCompetencyAdvisoryCard } from '@/components/OralCompetencyAdvisoryCard';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';
import { apiRequest, fetchAuthorizedBlobUrl } from '@/lib/api';

type AdminTopTabKey = 'pending' | 'approved' | 'open_requests' | 'active_assignments';

export function AdminSummaryTabs({
  metrics,
  activeTab,
  onSelectTab,
}: {
  metrics: any;
  activeTab?: AdminTopTabKey | null;
  onSelectTab?: (tab: AdminTopTabKey) => void;
}) {
  const { tr } = useLanguage();
  const [, navigate] = useLocation();

  const pendingCount = (metrics?.profilesUnderReview ?? 0) + (metrics?.correctionRequests ?? 0);
  const approvedCount = metrics?.approvedNurses ?? 0;
  const openRequestsCount = metrics?.openCareOpportunities ?? 0;
  const activeAssignmentsCount = metrics?.activeAssignments ?? metrics?.confirmedAssignments ?? 0;

  const tabs: {
    key: AdminTopTabKey;
    label: string;
    count: number;
    icon: typeof Clock;
    href: string;
  }[] = [
    {
      key: 'pending',
      label: tr('Pending Verification', 'सत्यापन लंबित'),
      count: pendingCount,
      icon: Clock,
      href: '/admin/applications?tab=pending',
    },
    {
      key: 'approved',
      label: tr('Approved & Available', 'स्वीकृत एवं उपलब्ध'),
      count: approvedCount,
      icon: CheckCircle2,
      href: '/admin/applications?tab=approved',
    },
    {
      key: 'open_requests',
      label: tr('Open Care Requests', 'खुले केयर अनुरोध'),
      count: openRequestsCount,
      icon: BriefcaseMedical,
      href: '/admin/duties',
    },
    {
      key: 'active_assignments',
      label: tr('Active Assignments', 'सक्रिय असाइनमेंट'),
      count: activeAssignmentsCount,
      icon: Stethoscope,
      href: '/admin/duties?tab=assignments',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {tabs.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.key;
        const handleClick = () => {
          if (onSelectTab && (item.key === 'pending' || item.key === 'approved')) {
            onSelectTab(item.key);
          } else {
            navigate(item.href);
          }
        };
        return (
          <button
            key={item.key}
            type="button"
            onClick={handleClick}
            className={`flex min-h-[60px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
              isActive
                ? 'border-[#214C38] bg-[#214C38] text-white shadow-sm'
                : 'border-[#DCE8DF] bg-white text-[#29332D] hover:border-[#8EAA91] hover:bg-[#F8F7F1]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  isActive ? 'bg-white/15 text-white' : 'bg-[#E4F1E7] text-[#214C38]'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <span className="truncate text-xs font-bold sm:text-sm">{item.label}</span>
            </div>
            <span
              className={`shrink-0 rounded-lg px-2.5 py-1 font-mono text-sm font-extrabold tabular-nums ${
                isActive ? 'bg-white text-[#214C38]' : 'bg-[#F8F7F1] text-[#214C38]'
              }`}
            >
              {item.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function AdminDashboardPage() {
  const { user } = useAuth();
  const { tr } = useLanguage();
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
          title={
            isAdmin
              ? tr('Admin Operations Console', 'एडमिन संचालन कंसोल')
              : tr('Clinical Reviewer Console', 'क्लिनिकल समीक्षक कंसोल')
          }
          subtitle={
            isAdmin
              ? tr(
                  'Live Supabase PostgreSQL v2 operations across nurse verifications, open care requests, duty offers, and active homecare assignments.',
                  'नर्स सत्यापन, खुले केयर अनुरोध, ड्यूटी ऑफ़र और सक्रिय होमकेयर असाइनमेंट का लाइव संचालन डैशबोर्ड।'
                )
              : tr(
                  'Live nurse verification queue, clinical screening alerts, document reviews, and active shift oversight.',
                  'लाइव नर्स सत्यापन कतार, क्लिनिकल स्क्रीनिंग अलर्ट, दस्तावेज़ समीक्षा और शिफ्ट निगरानी।'
                )
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/applications?tab=pending"
                className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#214C38] px-4 text-xs font-bold text-white hover:bg-[#193B2B] sm:text-sm"
              >
                <Users className="h-4 w-4" /> {tr('Review Nurse Queue', 'नर्स कतार समीक्षा')}
              </Link>
              <Link
                href="/admin/duties"
                className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DCE8DF] bg-white px-4 text-xs font-bold text-[#29332D] hover:bg-[#F8F7F1] sm:text-sm"
              >
                <BriefcaseMedical className="h-4 w-4 text-[#214C38]" />{' '}
                {isAdmin ? tr('Care Requests & Duties', 'केयर अनुरोध व ड्यूटी') : tr('Clinical Duty Review', 'ड्यूटी समीक्षा')}
              </Link>
            </div>
          }
        />

        {/* Top Summary Tabs with Live Counts */}
        <AdminSummaryTabs metrics={m} activeTab={null} />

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

function NurseQuickReviewPanel({
  userId,
  isAdmin,
  onDecisionComplete,
}: {
  userId: string;
  isAdmin: boolean;
  onDecisionComplete: () => Promise<void>;
}) {
  const { tr } = useLanguage();
  const [dossier, setDossier] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Signed URL document previewer state (60-second Supabase Storage URLs)
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  // 1-click decision state
  const [decisionBusy, setDecisionBusy] = useState<'approve' | 'correction' | null>(null);
  const [showCorrectionBox, setShowCorrectionBox] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const [docBusyId, setDocBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'warning'; text: string } | null>(null);

  const loadDossier = useCallback(async () => {
    setLoading(true);
    setError('');
    setNotice(null);
    setShowCorrectionBox(false);
    setCorrectionReason('');
    try {
      const res = await apiRequest(`/api/admin/applications/${userId}`);
      setDossier(res);
      const firstDoc = (res.documents || [])[0];
      setActiveDocId(firstDoc ? String(firstDoc.id) : null);
    } catch (err: any) {
      setError(err?.message || 'Unable to load nurse dossier.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadDossier();
  }, [loadDossier]);

  const docs: any[] = dossier?.documents || [];
  const activeDoc = docs.find((d) => String(d.id) === String(activeDocId)) || docs[0] || null;

  useEffect(() => {
    let revoked = false;
    let objectUrl: string | null = null;

    const loadPreview = async () => {
      if (!activeDoc?.storage_path) {
        setPreviewUrl(null);
        setPreviewMime('');
        setPreviewError('');
        return;
      }
      setPreviewLoading(true);
      setPreviewError('');
      try {
        const res = await fetchAuthorizedBlobUrl(`storage:${activeDoc.storage_path}`);
        if (revoked) {
          URL.revokeObjectURL(res.blobUrl);
          return;
        }
        objectUrl = res.blobUrl;
        setPreviewUrl(res.blobUrl);
        setPreviewMime(res.mimeType || activeDoc.mime_type || '');
      } catch (err: any) {
        if (!revoked) {
          setPreviewUrl(null);
          setPreviewError(err?.message || 'Unable to generate 60-second signed document preview.');
        }
      } finally {
        if (!revoked) setPreviewLoading(false);
      }
    };

    void loadPreview();
    return () => {
      revoked = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [activeDoc?.id, activeDoc?.storage_path, activeDoc?.mime_type]);

  const handleQuickApprove = async () => {
    setDecisionBusy('approve');
    setNotice(null);
    try {
      await apiRequest(`/api/admin/applications/${userId}/decision`, {
        method: 'POST',
        body: {
          status: 'Approved',
          reason: 'Verified profile, credentials, and clinical readiness via Admin Review Console.',
        },
      });
      setNotice({
        tone: 'success',
        text: tr(
          'Nurse approved! They can now apply for verified home-care shifts.',
          'नर्स स्वीकृत! अब वे सत्यापित होम-केयर शिफ्ट के लिए आवेदन कर सकती हैं।'
        ),
      });
      await Promise.all([loadDossier(), onDecisionComplete()]);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not approve nurse.' });
    } finally {
      setDecisionBusy(null);
    }
  };

  const handleRequestCorrection = async (e: FormEvent) => {
    e.preventDefault();
    if (!correctionReason.trim()) return;
    setDecisionBusy('correction');
    setNotice(null);
    try {
      await apiRequest(`/api/admin/applications/${userId}/decision`, {
        method: 'POST',
        body: {
          status: 'Correction Required',
          reason: correctionReason.trim(),
        },
      });
      setShowCorrectionBox(false);
      setCorrectionReason('');
      setNotice({
        tone: 'warning',
        text: tr(
          'Correction request sent to the nurse with your feedback.',
          'आपकी टिप्पणी के साथ सुधार अनुरोध नर्स को भेज दिया गया है।'
        ),
      });
      await Promise.all([loadDossier(), onDecisionComplete()]);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not request correction.' });
    } finally {
      setDecisionBusy(null);
    }
  };

  const handleDocVerify = async (docId: string, nextStatus: 'Verified' | 'Correction Required') => {
    setDocBusyId(docId);
    try {
      await apiRequest(`/api/admin/documents/${docId}/review`, {
        method: 'POST',
        body: {
          status: nextStatus,
          comment: nextStatus === 'Verified' ? 'Verified via side-by-side preview.' : 'Please upload a clearer copy.',
        },
      });
      await loadDossier();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to update document status.' });
    } finally {
      setDocBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-72 items-center justify-center gap-2 text-sm text-[#5A6C62]">
        <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" />
        {tr('Loading nurse verification dossier...', 'नर्स सत्यापन फ़ाइल लोड हो रही है...')}
      </div>
    );
  }

  if (error || !dossier) {
    return <InlineNotice tone="error">{error || 'Unable to load nurse dossier.'}</InlineNotice>;
  }

  const profile = dossier.profile || {};
  const screening = dossier.screening || null;
  const police = dossier.police || {};
  const scoreVal = screening?.knowledge_score ?? profile?.safety_screening_score ?? null;
  const isImage = previewMime.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(activeDoc?.file_name || '');

  return (
    <div className="space-y-4">
      {/* Nurse Header & Full Dossier Link */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6EFE8] pb-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-extrabold text-[#29332D]">{profile.full_name || 'Registered Nurse'}</h3>
            <StatusBadge status={profile.application_status || 'Submitted'} />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5A6C62]">
            <span className="font-mono font-bold text-[#214C38]">{profile.application_id}</span>
            <span>·</span>
            <span>{profile.qualification || 'Nursing Credential'}</span>
            <span>·</span>
            <span className="font-mono tabular-nums">{profile.experience_years ?? 0} yrs</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3 text-[#214C38]" />
              {profile.locality ? `${profile.locality}, ` : ''}
              {profile.city || 'Locality pending'}
            </span>
          </p>
        </div>

        <Link
          href={`/admin/applications/${userId}`}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] px-3 text-xs font-bold text-[#214C38] hover:bg-[#E4F1E7]"
        >
          {tr('Full Dossier', 'पूर्ण फ़ाइल')} <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

      {/* 1-Click Action Strip: Approve Nurse / Request Correction */}
      {isAdmin ? (
        <div className="rounded-xl border border-[#C5DEC9] bg-[#E4F1E7]/50 p-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-semibold text-[#29332D]">
              {tr('1-Click Verification Decision', '1-क्लिक सत्यापन निर्णय')}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={decisionBusy !== null}
                onClick={() => void handleQuickApprove()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#214C38] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#193B2B] disabled:opacity-50 sm:flex-none cursor-pointer"
              >
                {decisionBusy === 'approve' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {tr('Approve Nurse', 'नर्स स्वीकृत करें')}
              </button>
              <button
                type="button"
                disabled={decisionBusy !== null}
                onClick={() => setShowCorrectionBox((v) => !v)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 sm:flex-none cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                {tr('Request Correction', 'सुधार मांगें')}
              </button>
            </div>
          </div>

          {showCorrectionBox && (
            <form onSubmit={(e) => void handleRequestCorrection(e)} className="mt-3 space-y-2.5 border-t border-[#C5DEC9] pt-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Nursing Council certificate image is unclear',
                  'Government ID proof missing or unreadable',
                  'Police verification details incomplete',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCorrectionReason(preset)}
                    className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-50 cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  required
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder={tr('Specify exactly what the nurse needs to fix...', 'नर्स को क्या सुधारना है, स्पष्ट लिखें...')}
                  className="h-10 flex-1 rounded-xl border border-amber-300 bg-white px-3 text-xs text-[#29332D]"
                />
                <button
                  type="submit"
                  disabled={decisionBusy === 'correction'}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-700 px-4 text-xs font-bold text-white hover:bg-amber-800 cursor-pointer"
                >
                  {decisionBusy === 'correction' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {tr('Send Correction Request', 'सुधार अनुरोध भेजें')}
                </button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <InlineNotice tone="info">
          {tr(
            'Clinical Reviewer mode: Inspect documents & clinical screening score here, or open Full Dossier to submit a formal clinical recommendation.',
            'क्लिनिकल समीक्षक मोड: दस्तावेज़ और स्क्रीनिंग स्कोर यहाँ जांचें।'
          )}
        </InlineNotice>
      )}

      {/* Clinical Screening Score & Police Readiness Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6C62]">
            {tr('Clinical Screening Score', 'क्लिनिकल स्क्रीनिंग स्कोर')}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xl font-extrabold text-[#214C38] tabular-nums">
              {scoreVal != null ? `${scoreVal}%` : tr('Pending', 'लंबित')}
            </span>
            {screening?.risk_level && <StatusBadge status={screening.risk_level} />}
          </div>
          {typeof screening?.oral_competency?.advisory_score === 'number' && (
            <p className="mt-1 text-[11px] font-semibold text-amber-900">
              {tr('Oral AI Advisory:', 'मौखिक AI सलाहकार:')}{' '}
              <span className="font-mono">{screening.oral_competency.advisory_score}/100</span>
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6C62]">
            {tr('Police Verification', 'पुलिस सत्यापन')}
          </p>
          <div className="mt-1.5">
            <StatusBadge status={police?.status || 'Not Started'} />
          </div>
          {police?.reference_number && (
            <p className="mt-1 font-mono text-[11px] text-[#4A5A52]">Ref: {police.reference_number}</p>
          )}
        </div>

        <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6C62]">
            {tr('Uploaded Documents', 'अपलोड दस्तावेज़')}
          </p>
          <p className="mt-1 font-mono text-xl font-extrabold text-[#214C38] tabular-nums">{docs.length}</p>
          <p className="text-[11px] text-[#5A6C62]">
            {docs.filter((d) => d.status === 'Verified').length} {tr('verified', 'सत्यापित')}
          </p>
        </div>
      </div>

      {/* Side-by-Side Document Previews (60-Second Signed URLs) */}
      <div className="rounded-xl border border-[#DCE8DF] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#29332D]">
            <FileText className="h-4 w-4 text-[#214C38]" />
            {tr('Uploaded Document Previews (60s Signed URL)', 'अपलोड दस्तावेज़ पूर्वावलोकन (60s सुरक्षित लिंक)')}
          </h4>
          {activeDoc && isAdmin && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={docBusyId === String(activeDoc.id) || activeDoc.status === 'Verified'}
                onClick={() => void handleDocVerify(String(activeDoc.id), 'Verified')}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#E4F1E7] px-2.5 text-[11px] font-bold text-[#214C38] hover:bg-[#D2E8D7] disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> {tr('Verify Doc', 'सत्यापित करें')}
              </button>
              <button
                type="button"
                disabled={docBusyId === String(activeDoc.id)}
                onClick={() => void handleDocVerify(String(activeDoc.id), 'Correction Required')}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
              >
                <XCircle className="h-3.5 w-3.5" /> {tr('Flag Doc', 'सुधार चिह्नित करें')}
              </button>
            </div>
          )}
        </div>

        {docs.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-[#DCE8DF] bg-[#F8F7F1] p-6 text-center text-xs text-[#5A6C62]">
            {tr('This nurse has not uploaded any KYC or nursing council documents yet.', 'इस नर्स ने अभी कोई दस्तावेज़ अपलोड नहीं किया है।')}
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {/* Document Selector Tabs */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {docs.map((doc) => {
                const selected = String(doc.id) === String(activeDoc?.id);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setActiveDocId(String(doc.id))}
                    className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#214C38] bg-[#214C38] text-white'
                        : 'border-[#DCE8DF] bg-[#F8F7F1] text-[#29332D] hover:bg-[#E4F1E7]/60'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{doc.doc_type || doc.file_name || 'Document'}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        selected ? 'bg-white/20 text-white' : 'bg-white text-[#214C38]'
                      }`}
                    >
                      {doc.status || 'Uploaded'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live Inline Preview Frame */}
            <div className="overflow-hidden rounded-xl border border-[#DCE8DF] bg-[#F8F7F1]">
              {previewLoading ? (
                <div className="flex h-64 items-center justify-center gap-2 text-xs text-[#5A6C62]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#214C38]" />
                  {tr('Generating 60-second signed preview...', 'सुरक्षित 60-सेकंड दस्तावेज़ पूर्वावलोकन लोड हो रहा है...')}
                </div>
              ) : previewError ? (
                <div className="flex h-48 flex-col items-center justify-center gap-2 p-4 text-center text-xs text-amber-900">
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                  <p>{previewError}</p>
                </div>
              ) : previewUrl ? (
                isImage ? (
                  <div className="flex max-h-[360px] items-center justify-center bg-black/5 p-2">
                    <img
                      src={previewUrl}
                      alt={activeDoc?.file_name || 'Uploaded credential'}
                      className="max-h-[340px] rounded-lg object-contain"
                    />
                  </div>
                ) : (
                  <iframe
                    src={previewUrl}
                    title={activeDoc?.file_name || 'Document Preview'}
                    className="h-[360px] w-full bg-white"
                  />
                )
              ) : (
                <div className="flex h-40 items-center justify-center text-xs text-[#5A6C62]">
                  {tr('Select a document above to inspect.', 'जांचने के लिए ऊपर कोई दस्तावेज़ चुनें।')}
                </div>
              )}

              {activeDoc && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE8DF] bg-white px-3 py-2 text-[11px] text-[#5A6C62]">
                  <span className="truncate font-medium text-[#29332D]">
                    {activeDoc.file_name || activeDoc.doc_type} · {activeDoc.status || 'Pending Review'}
                  </span>
                  <span className="font-mono text-[10px] text-[#214C38]">nurse-kyc-docs · 60s Signed URL</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Oral Clinical Competency AI Advisory Breakdown (Pending Human Clinical Reviewer Sign-Off) */}
      {screening?.oral_competency && (
        <OralCompetencyAdvisoryCard oral={screening.oral_competency} compact showTranscripts />
      )}
    </div>
  );
}

export function AdminApplicationsPage() {
  const { user } = useAuth();
  const { tr } = useLanguage();
  const isAdmin = user?.role === 'admin';
  const searchString = useSearch();

  const resolveInitialStatus = (qs: string) => {
    const t = new URLSearchParams(qs).get('tab');
    if (t === 'pending') return 'PendingVerification';
    if (t === 'approved') return 'Approved';
    return 'PendingVerification';
  };

  const [apps, setApps] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>(() =>
    resolveInitialStatus(searchString || (typeof window !== 'undefined' ? window.location.search : ''))
  );
  const [risk, setRisk] = useState('All');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(searchString).get('tab');
    if (t === 'pending') setStatus('PendingVerification');
    else if (t === 'approved') setStatus('Approved');
  }, [searchString]);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (status !== 'All') params.set('status', status);
    if (risk !== 'All') params.set('risk', risk);
    try {
      const [appsRes, metricsRes] = await Promise.all([
        apiRequest(`/api/admin/applications?${params.toString()}`),
        apiRequest('/api/admin/metrics'),
      ]);
      const list = appsRes.applications || [];
      setApps(list);
      setMetrics(metricsRes.metrics || null);
      setSelectedUserId((prev) => {
        if (prev && list.some((a: any) => String(a.user_id) === String(prev))) return prev;
        return list[0] ? String(list[0].user_id) : null;
      });
    } finally {
      setLoading(false);
    }
  }, [search, status, risk]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(t);
  }, [load]);

  const activeTopTab: AdminTopTabKey | null =
    status === 'PendingVerification' ? 'pending' : status === 'Approved' ? 'approved' : null;

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <SectionHeader
          title={tr('Nurse Verification & Review Console', 'नर्स सत्यापन एवं समीक्षा कंसोल')}
          subtitle={tr(
            'Inspect uploaded credentials via 60-second signed URLs, check clinical screening scores, and approve or request corrections in one click.',
            '60-सेकंड सुरक्षित लिंक से दस्तावेज़ जांचें, क्लिनिकल स्कोर देखें और एक क्लिक में स्वीकृति या सुधार अनुरोध भेजें।'
          )}
        />

        {/* Top 4 Live-Count Summary Tabs */}
        <AdminSummaryTabs
          metrics={metrics}
          activeTab={activeTopTab}
          onSelectTab={(tab) => {
            if (tab === 'pending') setStatus('PendingVerification');
            if (tab === 'approved') setStatus('Approved');
          }}
        />

        {/* Search & Filter Bar */}
        <SurfaceCard className="p-3.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A6C62]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr('Search nurse name, ID, locality, city...', 'नर्स नाम, आईडी, क्षेत्र या शहर खोजें...')}
                className="h-10 w-full rounded-xl border border-[#DCE8DF] bg-[#F8F7F1]/50 pl-9 pr-3 text-sm focus:border-[#214C38] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-10 rounded-xl border border-[#DCE8DF] bg-white px-3 text-sm font-medium text-[#29332D]"
            >
              <option value="PendingVerification">{tr('Pending Verification Queue', 'सत्यापन लंबित कतार')}</option>
              <option value="Approved">{tr('Approved & Available', 'स्वीकृत एवं उपलब्ध')}</option>
              <option value="All">{tr('All Nurse Profiles', 'सभी नर्स प्रोफ़ाइल')}</option>
              <option value="Submitted">Submitted</option>
              <option value="Under Review">Under Review</option>
              <option value="Correction Required">Correction Required</option>
              <option value="Rejected">Rejected</option>
              <option value="Suspended">Suspended</option>
            </select>

            <select
              value={risk}
              onChange={(e) => setRisk(e.target.value)}
              className="h-10 rounded-xl border border-[#DCE8DF] bg-white px-3 text-sm font-medium text-[#29332D]"
            >
              <option value="All">{tr('All Clinical Risk Levels', 'सभी क्लिनिकल जोखिम स्तर')}</option>
              <option value="High">High Risk Flags</option>
              <option value="Medium">Medium Risk</option>
              <option value="Low">Low Risk</option>
              <option value="Pending">Screening Pending</option>
            </select>
          </div>
        </SurfaceCard>

        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#5A6C62]">
            <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" />{' '}
            {tr('Loading nurse queue...', 'नर्स कतार लोड हो रही है...')}
          </div>
        ) : apps.length === 0 ? (
          <SurfaceCard className="p-10 text-center text-sm text-[#5A6C62]">
            {tr('No nurse applications match this tab or filter.', 'इस टैब या फ़िल्टर में कोई नर्स आवेदन नहीं मिला।')}
          </SurfaceCard>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left Queue Column */}
            <div className="space-y-2.5 lg:col-span-5">
              {apps.map((a) => {
                const isSelected = String(a.user_id) === String(selectedUserId);
                return (
                  <button
                    key={a.user_id}
                    type="button"
                    onClick={() => {
                      setSelectedUserId(String(a.user_id));
                      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                        setMobileModalOpen(true);
                      }
                    }}
                    className={`w-full rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#214C38] bg-[#E4F1E7]/50 shadow-sm'
                        : 'border-[#DCE8DF] bg-white hover:border-[#8EAA91] hover:bg-[#F8F7F1]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[#29332D]">{a.full_name}</p>
                        <p className="font-mono text-[11px] font-semibold text-[#214C38]">{a.application_id}</p>
                      </div>
                      <StatusBadge status={a.application_status} />
                    </div>

                    <p className="mt-2 text-xs text-[#4A5A52]">
                      {a.qualification || '—'} · {a.locality ? `${a.locality}, ` : ''}
                      {a.city || 'No city'} · {a.experience_years || 0} yrs
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6EFE8] pt-2 text-[11px] text-[#5A6C62]">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <FileText className="h-3.5 w-3.5 text-[#214C38]" />
                          <span className="font-mono tabular-nums">{a.docs_count ?? 0}</span> {tr('docs', 'दस्तावेज़')}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium">
                          <ShieldCheck className="h-3.5 w-3.5 text-[#214C38]" />
                          {a.police_status || 'Not Started'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-[#214C38] tabular-nums">
                          {tr('Score', 'स्कोर')}: {a.knowledge_score != null ? `${a.knowledge_score}%` : '—'}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-0.5 font-bold text-[#214C38]">
                        {tr('Inspect', 'जांचें')} <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Sticky Side-by-Side Review Panel (Desktop) */}
            <div className="hidden lg:col-span-7 lg:block">
              <SurfaceCard className="sticky top-20 border-[#DCE8DF] p-5">
                {selectedUserId ? (
                  <NurseQuickReviewPanel
                    userId={selectedUserId}
                    isAdmin={isAdmin}
                    onDecisionComplete={load}
                  />
                ) : (
                  <div className="flex h-64 items-center justify-center text-sm text-[#5A6C62]">
                    {tr('Select a nurse from the left queue to inspect documents and approve.', 'जांच और स्वीकृति के लिए बाईं ओर से किसी नर्स को चुनें।')}
                  </div>
                )}
              </SurfaceCard>
            </div>
          </div>
        )}

        {/* Mobile Side-by-Side Review Sheet */}
        <ModalSheet
          open={mobileModalOpen && Boolean(selectedUserId)}
          onClose={() => setMobileModalOpen(false)}
          title={tr('Nurse Quick Review & Document Preview', 'नर्स त्वरित समीक्षा व दस्तावेज़ पूर्वावलोकन')}
          subtitle={tr('60-second signed previews & 1-click decision', '60-सेकंड सुरक्षित पूर्वावलोकन और 1-क्लिक निर्णय')}
        >
          {selectedUserId && (
            <NurseQuickReviewPanel
              userId={selectedUserId}
              isAdmin={isAdmin}
              onDecisionComplete={load}
            />
          )}
        </ModalSheet>
      </div>
    </WorkspaceShell>
  );
}
