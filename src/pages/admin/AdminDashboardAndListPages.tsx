import { useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BriefcaseMedical,
  ClipboardCheck,
  Loader2,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { apiRequest } from '@/lib/api';

export function AdminDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [support, setSupport] = useState<any[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [metricsRes, supportRes] = await Promise.all([
        apiRequest('/api/admin/metrics'),
        apiRequest('/api/admin/support'),
      ]);
      setData(metricsRes);
      setSupport(supportRes.tickets || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Admin metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReplySupport = async (ticketId: number) => {
    const reply = (replyDrafts[ticketId] || '').trim();
    if (!reply) return;
    await apiRequest(`/api/admin/support/${ticketId}/reply`, { method: 'POST', body: { reply } });
    setReplyDrafts((prev) => ({ ...prev, [ticketId]: '' }));
    await load();
  };

  if (loading) {
    return (
      <WorkspaceShell>
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading Admin Operations Desk...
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
    { label: 'Under Review Queue', value: m.underReview, href: '/admin/applications', accent: 'text-[#145DA0]' },
    { label: 'Badge Slots Booked', value: m.pendingAssessments, href: '/admin/applications', accent: 'text-[#1BA39C]' },
    { label: 'High-Risk AI Flags', value: m.highRiskFlags, href: '/admin/applications', accent: 'text-red-600' },
    { label: 'Active Verified Badges', value: m.verifiedBadges, href: '/admin/applications', accent: 'text-emerald-700' },
    { label: 'Approved Nurses', value: m.approved, href: '/admin/applications', accent: 'text-[#172B4D]' },
    { label: 'Correction Required', value: m.correctionRequired, href: '/admin/applications', accent: 'text-amber-700' },
    { label: 'Police Checks Pending', value: m.policePending, href: '/admin/applications', accent: 'text-[#145DA0]' },
    { label: 'Open Care Duties', value: m.openDuties, href: '/admin/duties', accent: 'text-[#1BA39C]' },
  ];

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Admin Operations Overview"
          subtitle="Live verification queues, ₹500 practical assessment pipeline, and care-duty coordination metrics."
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
                <BriefcaseMedical className="h-4 w-4 text-[#1BA39C]" /> Match Duties
              </Link>
            </div>
          }
        />

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((k) => (
            <Link key={k.label} href={k.href}>
              <SurfaceCard className="p-4 transition-colors hover:border-[#145DA0]/40">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{k.label}</p>
                <p className={`mt-2 font-mono text-2xl font-bold tabular-nums ${k.accent}`}>{k.value}</p>
              </SurfaceCard>
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent Compliance Audit Trail */}
          <SurfaceCard className="p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#172B4D]">
                <ClipboardCheck className="h-4 w-4 text-[#145DA0]" /> Recent Compliance Audit Log
              </h2>
              <span className="text-xs text-slate-400">Latest 12 actions</span>
            </div>
            <div className="mt-4 divide-y divide-slate-100">
              {(data.recentAudit || []).map((a: any) => (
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
                  </p>
                </div>
              ))}
            </div>
          </SurfaceCard>

          {/* Nurse Support Inbox */}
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
        </div>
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
              <option value="All">All Statuses</option>
              <option value="Under Review">Under Review</option>
              <option value="Correction Required">Correction Required</option>
              <option value="Approved">Approved</option>
              <option value="Draft">Draft</option>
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
              <option value="Verified">Verified Badge Active</option>
              <option value="In Progress">Assessment In Progress</option>
              <option value="Not Applied">Not Applied</option>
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
                          <StatusBadge status={a.application_status} />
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
                          <StatusBadge status={a.badge_status || 'Not Applied'} />
                          {a.assessment_status === 'Slot Booked' && (
                            <p className="mt-0.5 text-[11px] font-semibold text-[#145DA0]">Slot Booked</p>
                          )}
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
