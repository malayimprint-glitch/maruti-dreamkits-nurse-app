import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  HeartPulse,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  Scale,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { apiRequest, fetchAuthorizedBlobUrl } from '@/lib/api';

const AGENCY_STATUSES = [
  'New',
  'Contacted',
  'Demo Scheduled',
  'Demo Completed',
  'Proposal Sent',
  'Converted',
  'Not Proceeding',
] as const;

const AGENCY_INTERESTS = [
  'DreamCare OS',
  'White-label Solution',
  'Agency Partnership',
  'Custom Homecare Platform',
] as const;

const FAMILY_STATUSES = [
  'New',
  'Contacted',
  'Requirement Under Review',
  'Professional Search',
  'Coordination in Progress',
  'Closed',
] as const;

const FAMILY_CATEGORIES = [
  'Home Nursing',
  'Elderly Care',
  'Bedridden Patient Care',
  'Post-hospitalisation Care',
  'Stroke Recovery Support',
  'Specialised Nursing Care',
  'Tracheostomy Care',
  'Tube Feeding Support',
  'Palliative Care',
  'Long-term & Short-term Homecare Support',
] as const;

const PRIVACY_STATUSES = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Closed'] as const;
const PRIVACY_TYPES = [
  'Data Access Request',
  'Data Correction Request',
  'Consent Withdrawal / Restriction',
  'Account Closure & Data Deletion Request',
  'Privacy Grievance / Complaint',
] as const;

const LEGAL_FIELD_LABELS: { key: string; label: string; multiline?: boolean }[] = [
  { key: 'legal_entity_name', label: 'Legal Entity Name (Data Fiduciary)' },
  { key: 'legal_effective_date', label: 'Policy Effective / Last Reviewed Date' },
  { key: 'registered_address', label: 'Registered Business Address', multiline: true },
  { key: 'privacy_contact_email', label: 'Privacy & Data Protection Contact Email' },
  { key: 'grievance_officer_name', label: 'Designated Grievance Officer Name' },
  { key: 'grievance_officer_contact', label: 'Grievance Officer Contact (Email / Phone / Hours)' },
  { key: 'grievance_response_timeline', label: 'Grievance Acknowledgement & Resolution Timeline' },
  { key: 'retention_period_summary', label: 'Data Retention & Statutory Period Summary', multiline: true },
  { key: 'refund_terms_summary', label: 'Business-Approved Cancellation & Refund Policy Terms', multiline: true },
];

export function AdminEnquiriesPage() {
  const initialTab = (() => {
    if (typeof window === 'undefined') return 'agency';
    const q = new URLSearchParams(window.location.search).get('tab');
    if (q === 'family' || q === 'privacy' || q === 'system' || q === 'agency') return q;
    return 'agency';
  })() as 'agency' | 'family' | 'privacy' | 'system';

  const [activeTab, setActiveTab] = useState<'agency' | 'family' | 'privacy' | 'system'>(initialTab);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Agency demo enquiries state
  const [agencyList, setAgencyList] = useState<any[]>([]);
  const [agencySummary, setAgencySummary] = useState<any>({ total: 0, newCount: 0, demosScheduled: 0, converted: 0 });
  const [agencySearch, setAgencySearch] = useState('');
  const [agencyStatusFilter, setAgencyStatusFilter] = useState('All');
  const [agencyInterestFilter, setAgencyInterestFilter] = useState('All');
  const [agencyLoading, setAgencyLoading] = useState(true);
  const [agencyDrafts, setAgencyDrafts] = useState<
    Record<number, { status: string; demo_scheduled_date: string; internal_notes: string }>
  >({});
  const [savingAgencyId, setSavingAgencyId] = useState<number | null>(null);

  // Family care enquiries state
  const [familyList, setFamilyList] = useState<any[]>([]);
  const [familySummary, setFamilySummary] = useState<any>({ total: 0, newCount: 0, inProgress: 0, byStatus: {} });
  const [familySearch, setFamilySearch] = useState('');
  const [familyCityFilter, setFamilyCityFilter] = useState('');
  const [familyCategoryFilter, setFamilyCategoryFilter] = useState('All');
  const [familyStatusFilter, setFamilyStatusFilter] = useState('All');
  const [familyLoading, setFamilyLoading] = useState(true);
  const [familyDrafts, setFamilyDrafts] = useState<Record<number, { status: string; internal_notes: string }>>({});
  const [savingFamilyId, setSavingFamilyId] = useState<number | null>(null);

  // Privacy & Grievance Requests state
  const [privacyList, setPrivacyList] = useState<any[]>([]);
  const [privacySearch, setPrivacySearch] = useState('');
  const [privacyStatusFilter, setPrivacyStatusFilter] = useState('All');
  const [privacyTypeFilter, setPrivacyTypeFilter] = useState('All');
  const [privacyLoading, setPrivacyLoading] = useState(true);
  const [privacyDrafts, setPrivacyDrafts] = useState<Record<number, { status: string; admin_response: string }>>({});
  const [savingPrivacyId, setSavingPrivacyId] = useState<number | null>(null);

  // System Export, Backups & Legal Config state
  const [backups, setBackups] = useState<any[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [legalConfig, setLegalConfig] = useState<Record<string, string>>({});
  const [savingLegal, setSavingLegal] = useState(false);

  const loadAgency = useCallback(async () => {
    setAgencyLoading(true);
    try {
      const qs = new URLSearchParams();
      if (agencyStatusFilter !== 'All') qs.set('status', agencyStatusFilter);
      if (agencyInterestFilter !== 'All') qs.set('interestedIn', agencyInterestFilter);
      if (agencySearch.trim()) qs.set('q', agencySearch.trim());
      const res = await apiRequest(`/api/admin/enquiries/agency-demo${qs.toString() ? `?${qs.toString()}` : ''}`);
      setAgencyList(res.enquiries || []);
      setAgencySummary(res.summary || { total: 0, newCount: 0, demosScheduled: 0, converted: 0 });
      const drafts: Record<number, { status: string; demo_scheduled_date: string; internal_notes: string }> = {};
      for (const item of res.enquiries || []) {
        drafts[item.id] = {
          status: item.status || 'New',
          demo_scheduled_date: item.demo_scheduled_date || '',
          internal_notes: item.internal_notes || '',
        };
      }
      setAgencyDrafts(drafts);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load agency demo enquiries.' });
    } finally {
      setAgencyLoading(false);
    }
  }, [agencyStatusFilter, agencyInterestFilter, agencySearch]);

  const loadFamily = useCallback(async () => {
    setFamilyLoading(true);
    try {
      const qs = new URLSearchParams();
      if (familyStatusFilter !== 'All') qs.set('status', familyStatusFilter);
      if (familyCategoryFilter !== 'All') qs.set('category', familyCategoryFilter);
      if (familyCityFilter.trim()) qs.set('city', familyCityFilter.trim());
      if (familySearch.trim()) qs.set('q', familySearch.trim());
      const res = await apiRequest(`/api/admin/enquiries/family-care${qs.toString() ? `?${qs.toString()}` : ''}`);
      setFamilyList(res.enquiries || []);
      setFamilySummary(res.summary || { total: 0, newCount: 0, inProgress: 0, byStatus: {} });
      const drafts: Record<number, { status: string; internal_notes: string }> = {};
      for (const item of res.enquiries || []) {
        drafts[item.id] = {
          status: item.status || 'New',
          internal_notes: item.internal_notes || '',
        };
      }
      setFamilyDrafts(drafts);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load family care enquiries.' });
    } finally {
      setFamilyLoading(false);
    }
  }, [familyStatusFilter, familyCategoryFilter, familyCityFilter, familySearch]);

  const loadPrivacyRequests = useCallback(async () => {
    setPrivacyLoading(true);
    try {
      const qs = new URLSearchParams();
      if (privacyStatusFilter !== 'All') qs.set('status', privacyStatusFilter);
      if (privacyTypeFilter !== 'All') qs.set('type', privacyTypeFilter);
      if (privacySearch.trim()) qs.set('q', privacySearch.trim());
      const res = await apiRequest(`/api/admin/privacy/requests${qs.toString() ? `?${qs.toString()}` : ''}`);
      setPrivacyList(res.requests || []);
      const drafts: Record<number, { status: string; admin_response: string }> = {};
      for (const r of res.requests || []) {
        drafts[r.id] = {
          status: r.status || 'Submitted',
          admin_response: r.admin_response || '',
        };
      }
      setPrivacyDrafts(drafts);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load privacy & grievance requests.' });
    } finally {
      setPrivacyLoading(false);
    }
  }, [privacyStatusFilter, privacyTypeFilter, privacySearch]);

  const loadSystemGovernance = useCallback(async () => {
    setBackupsLoading(true);
    try {
      const [bRes, lRes] = await Promise.all([
        apiRequest('/api/admin/system/backups'),
        apiRequest('/api/legal/config'),
      ]);
      setBackups(bRes.backups || []);
      setLegalConfig(lRes.legalConfig || {});
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load backup & legal settings.' });
    } finally {
      setBackupsLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => void loadAgency(), 150);
    return () => window.clearTimeout(t);
  }, [loadAgency]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadFamily(), 150);
    return () => window.clearTimeout(t);
  }, [loadFamily]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadPrivacyRequests(), 150);
    return () => window.clearTimeout(t);
  }, [loadPrivacyRequests]);

  useEffect(() => {
    void loadSystemGovernance();
  }, [loadSystemGovernance]);

  const handleSaveAgency = async (id: number, enquiryRef: string) => {
    const draft = agencyDrafts[id];
    if (!draft) return;
    setSavingAgencyId(id);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/enquiries/agency-demo/${id}`, {
        method: 'PATCH',
        body: draft,
      });
      setNotice({ tone: 'success', text: `Updated agency enquiry ${enquiryRef} (${draft.status}).` });
      await loadAgency();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Failed to save agency enquiry update.' });
    } finally {
      setSavingAgencyId(null);
    }
  };

  const handleSaveFamily = async (id: number, enquiryRef: string) => {
    const draft = familyDrafts[id];
    if (!draft) return;
    setSavingFamilyId(id);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/enquiries/family-care/${id}`, {
        method: 'PATCH',
        body: draft,
      });
      setNotice({ tone: 'success', text: `Updated confidential family enquiry ${enquiryRef} (${draft.status}).` });
      await loadFamily();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Failed to save family enquiry update.' });
    } finally {
      setSavingFamilyId(null);
    }
  };

  const handleSavePrivacy = async (id: number, requestRef: string) => {
    const draft = privacyDrafts[id];
    if (!draft) return;
    if (!draft.admin_response || draft.admin_response.trim().length < 4) {
      setNotice({ tone: 'error', text: 'Please enter a response note (4+ characters) before saving.' });
      return;
    }
    setSavingPrivacyId(id);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/privacy/requests/${id}`, {
        method: 'PATCH',
        body: draft,
      });
      setNotice({ tone: 'success', text: `Updated privacy request ${requestRef} (${draft.status}).` });
      await loadPrivacyRequests();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Failed to update privacy request.' });
    } finally {
      setSavingPrivacyId(null);
    }
  };

  const triggerAuthenticatedDownload = async (url: string, filename: string, key: string) => {
    setDownloadingKey(key);
    setNotice(null);
    try {
      const { blobUrl } = await fetchAuthorizedBlobUrl(url);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      setNotice({ tone: 'success', text: `Downloaded ${filename} (action logged in Admin audit trail).` });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Authenticated download failed.' });
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setNotice(null);
    try {
      const res = await apiRequest('/api/admin/system/backup', { method: 'POST' });
      setNotice({
        tone: 'success',
        text: `Live SQLite backup created: ${res.backup?.fileName} (${Math.round((res.backup?.sizeBytes || 0) / 1024)} KB).`,
      });
      await loadSystemGovernance();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not create SQLite backup.' });
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleSaveLegalConfig = async () => {
    setSavingLegal(true);
    setNotice(null);
    try {
      const res = await apiRequest('/api/admin/legal/config', {
        method: 'PUT',
        body: legalConfig,
      });
      if (res.legalConfig) setLegalConfig(res.legalConfig);
      setNotice({
        tone: 'success',
        text: 'Legal & Governance configuration saved. Updated values now reflect immediately in the public Legal Document Centre.',
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not update legal configuration.' });
    } finally {
      setSavingLegal(false);
    }
  };

  const openPrivacyCount = privacyList.filter((r) => !['Resolved', 'Closed'].includes(r.status)).length;

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Ecosystem Enquiries, Privacy & Governance Desk"
          subtitle="Admin-only management for DreamCare OS agency leads, confidential family requests, DPDP privacy/grievance tickets, nurse exports, SQLite backups, and legal config."
        />

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {/* Tab Switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#DCE8DF] bg-white p-1.5 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab('agency')}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
              activeTab === 'agency' ? 'bg-[#214C38] text-white' : 'text-[#4A5A52] hover:bg-[#F8F7F1]'
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span>Agency Demos ({agencySummary.total ?? 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('family')}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
              activeTab === 'family' ? 'bg-[#214C38] text-white' : 'text-[#4A5A52] hover:bg-[#F8F7F1]'
            }`}
          >
            <HeartPulse className="h-4 w-4" />
            <span>Family Care ({familySummary.total ?? 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
              activeTab === 'privacy' ? 'bg-[#214C38] text-white' : 'text-[#4A5A52] hover:bg-[#F8F7F1]'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Privacy & Grievances ({openPrivacyCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('system')}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
              activeTab === 'system' ? 'bg-[#214C38] text-white' : 'text-[#4A5A52] hover:bg-[#F8F7F1]'
            }`}
          >
            <Database className="h-4 w-4" />
            <span>Export, Backups & Legal</span>
          </button>
        </div>

        {/* =====================================================================
            TAB 1: AGENCY DEMO ENQUIRIES (DreamCare OS & White-label)
        ===================================================================== */}
        {activeTab === 'agency' && (
          <div className="space-y-5">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Total Enquiries', val: agencySummary.total ?? 0, tone: 'text-[#172B4D]' },
                { label: 'New Leads', val: agencySummary.newCount ?? 0, tone: 'text-[#145DA0]' },
                { label: 'Demos Scheduled', val: agencySummary.demosScheduled ?? 0, tone: 'text-[#1BA39C]' },
                { label: 'Converted', val: agencySummary.converted ?? 0, tone: 'text-emerald-700' },
              ].map((stat) => (
                <SurfaceCard key={stat.label} className="p-4">
                  <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                  <p className={`mt-1 font-display text-2xl font-extrabold ${stat.tone}`}>{stat.val}</p>
                </SurfaceCard>
              ))}
            </div>

            {/* Filters */}
            <SurfaceCard className="p-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={agencySearch}
                    onChange={(e) => setAgencySearch(e.target.value)}
                    placeholder="Search reference, organisation, name, email, city..."
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-3">
                  <select
                    value={agencyStatusFilter}
                    onChange={(e) => setAgencyStatusFilter(e.target.value)}
                    aria-label="Filter agency enquiries by status"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  >
                    <option value="All">All Statuses</option>
                    {AGENCY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-4">
                  <select
                    value={agencyInterestFilter}
                    onChange={(e) => setAgencyInterestFilter(e.target.value)}
                    aria-label="Filter agency enquiries by interest"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  >
                    <option value="All">All Product Interests</option>
                    {AGENCY_INTERESTS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </SurfaceCard>

            {/* List */}
            {agencyLoading ? (
              <div className="flex h-40 items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#145DA0]" /> Loading agency demo enquiries...
              </div>
            ) : agencyList.length === 0 ? (
              <SurfaceCard className="p-8 text-center text-sm text-slate-500">
                No agency demo enquiries match the current filter.
              </SurfaceCard>
            ) : (
              <div className="space-y-4">
                {agencyList.map((item) => {
                  const draft = agencyDrafts[item.id] || {
                    status: item.status,
                    demo_scheduled_date: item.demo_scheduled_date || '',
                    internal_notes: item.internal_notes || '',
                  };
                  return (
                    <SurfaceCard key={item.id} className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#145DA0]">{item.enquiry_ref}</span>
                            <StatusBadge status={item.status} />
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-[#172B4D]">
                              {item.interested_in}
                            </span>
                          </div>
                          <h3 className="mt-1.5 font-display text-base font-bold text-[#172B4D]">
                            {item.organisation_name} · <span className="font-semibold text-[#4A5D75]">{item.full_name}</span>
                          </h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <Mail className="h-3.5 w-3.5 text-slate-400" /> {item.work_email}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3.5 w-3.5 text-slate-400" /> {item.mobile}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-slate-400" /> {item.city}
                            </span>
                          </div>
                        </div>
                        <div className="text-right text-xs text-slate-500">
                          <p>Submitted: {String(item.created_at || '').slice(0, 16)}</p>
                          {item.assigned_admin_name && <p>Last updated by: {item.assigned_admin_name}</p>}
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                        {/* Organisation Snapshot */}
                        <div className="space-y-2.5 lg:col-span-5">
                          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                            <div>
                              <p className="text-[11px] text-slate-500">Type</p>
                              <p className="mt-0.5 font-semibold text-[#172B4D]">{item.organisation_type}</p>
                            </div>
                            <div>
                              <p className="text-[11px] text-slate-500">Patients</p>
                              <p className="mt-0.5 font-semibold text-[#172B4D]">{item.approx_patients}</p>
                            </div>
                            <div>
                              <p className="text-[11px] text-slate-500">Nurses</p>
                              <p className="mt-0.5 font-semibold text-[#172B4D]">{item.approx_nurses}</p>
                            </div>
                          </div>
                          {item.message && (
                            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-[#4A5D75]">
                              <p className="font-semibold text-[#172B4D]">Agency Requirements</p>
                              <p className="mt-1 whitespace-pre-wrap">{item.message}</p>
                            </div>
                          )}
                        </div>

                        {/* Admin Tracking Controls */}
                        <div className="space-y-3 lg:col-span-7">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="block text-xs font-semibold text-[#172B4D]">Pipeline Status</label>
                              <select
                                value={draft.status}
                                onChange={(e) =>
                                  setAgencyDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: { ...draft, status: e.target.value },
                                  }))
                                }
                                className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                              >
                                {AGENCY_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="flex items-center gap-1 text-xs font-semibold text-[#172B4D]">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                Demo Scheduled Date
                              </label>
                              <input
                                type="date"
                                value={draft.demo_scheduled_date}
                                onChange={(e) =>
                                  setAgencyDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: { ...draft, demo_scheduled_date: e.target.value },
                                  }))
                                }
                                className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#172B4D]">Internal Admin Notes</label>
                            <textarea
                              rows={2}
                              value={draft.internal_notes}
                              onChange={(e) =>
                                setAgencyDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: { ...draft, internal_notes: e.target.value },
                                }))
                              }
                              placeholder="Record discovery call takeaways, white-label scope, proposal details..."
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                            />
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={savingAgencyId === item.id}
                              onClick={() => void handleSaveAgency(item.id, item.enquiry_ref)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-xs font-bold text-white hover:bg-[#0F487D] disabled:opacity-60"
                            >
                              {savingAgencyId === item.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Save className="h-3.5 w-3.5" />
                              )}
                              Save Update
                            </button>
                          </div>
                        </div>
                      </div>
                    </SurfaceCard>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =====================================================================
            TAB 2: CONFIDENTIAL FAMILY / PATIENT ENQUIRIES
        ===================================================================== */}
        {activeTab === 'family' && (
          <div className="space-y-5">
            <InlineNotice tone="warning" title="Confidential Patient & Family Records — Admin Eyes Only">
              Family care enquiries contain private phone numbers and patient medical requirements. This queue is
              strictly restricted to Admin accounts and must never be shared with public users or nurses without family
              authorisation.
            </InlineNotice>

            {/* Summary Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Total Care Enquiries', val: familySummary.total ?? 0, tone: 'text-[#172B4D]' },
                { label: 'New Requests', val: familySummary.newCount ?? 0, tone: 'text-[#145DA0]' },
                { label: 'Active Coordination', val: familySummary.inProgress ?? 0, tone: 'text-[#1BA39C]' },
                { label: 'Closed', val: familySummary.byStatus?.Closed ?? 0, tone: 'text-slate-600' },
              ].map((stat) => (
                <SurfaceCard key={stat.label} className="p-4">
                  <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                  <p className={`mt-1 font-display text-2xl font-extrabold ${stat.tone}`}>{stat.val}</p>
                </SurfaceCard>
              ))}
            </div>

            {/* Filters */}
            <SurfaceCard className="p-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="relative md:col-span-4">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={familySearch}
                    onChange={(e) => setFamilySearch(e.target.value)}
                    placeholder="Search ref, family name, mobile, care need..."
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <input
                    type="text"
                    value={familyCityFilter}
                    onChange={(e) => setFamilyCityFilter(e.target.value)}
                    placeholder="Filter city..."
                    aria-label="Filter by city"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-3">
                  <select
                    value={familyCategoryFilter}
                    onChange={(e) => setFamilyCategoryFilter(e.target.value)}
                    aria-label="Filter by care category"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  >
                    <option value="All">All Care Categories</option>
                    {FAMILY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <select
                    value={familyStatusFilter}
                    onChange={(e) => setFamilyStatusFilter(e.target.value)}
                    aria-label="Filter family enquiries by status"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  >
                    <option value="All">All Statuses</option>
                    {FAMILY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </SurfaceCard>

            {/* List */}
            {familyLoading ? (
              <div className="flex h-40 items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#145DA0]" /> Loading confidential family enquiries...
              </div>
            ) : familyList.length === 0 ? (
              <SurfaceCard className="p-8 text-center text-sm text-slate-500">
                No family care enquiries match the current filter.
              </SurfaceCard>
            ) : (
              <div className="space-y-4">
                {familyList.map((item) => {
                  const draft = familyDrafts[item.id] || {
                    status: item.status,
                    internal_notes: item.internal_notes || '',
                  };
                  return (
                    <SurfaceCard key={item.id} className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#145DA0]">
                              <Lock className="h-3 w-3" />
                              {item.enquiry_ref}
                            </span>
                            <StatusBadge status={item.status} />
                            <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">
                              {item.required_care_category}
                            </span>
                          </div>
                          <h3 className="mt-1.5 font-display text-base font-bold text-[#172B4D]">{item.full_name}</h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3.5 w-3.5 text-slate-400" /> {item.mobile}
                            </span>
                            {item.email && (
                              <span className="inline-flex items-center gap-1">
                                <Mail className="h-3.5 w-3.5 text-slate-400" /> {item.email}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-slate-400" /> {item.city_locality}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5 text-slate-400" /> {item.preferred_duty_type}
                            </span>
                            {item.expected_start_date && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" /> Start: {item.expected_start_date}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right text-xs text-slate-500">
                          <p>Submitted: {String(item.created_at || '').slice(0, 16)}</p>
                          {item.assigned_admin_name && <p>Last updated by: {item.assigned_admin_name}</p>}
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="space-y-2.5 lg:col-span-6">
                          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-[#4A5D75]">
                            <p className="font-semibold text-[#172B4D]">Confidential Patient Care Requirement</p>
                            <p className="mt-1 whitespace-pre-wrap">{item.patient_care_requirement}</p>
                          </div>
                          {item.message && (
                            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-[#4A5D75]">
                              <p className="font-semibold text-[#172B4D]">Additional Family Message</p>
                              <p className="mt-1 whitespace-pre-wrap">{item.message}</p>
                            </div>
                          )}
                        </div>

                        <div className="space-y-3 lg:col-span-6">
                          <div>
                            <label className="block text-xs font-semibold text-[#172B4D]">Coordination Status</label>
                            <select
                              value={draft.status}
                              onChange={(e) =>
                                setFamilyDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: { ...draft, status: e.target.value },
                                }))
                              }
                              className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                            >
                              {FAMILY_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#172B4D]">
                              Internal Coordination Notes
                            </label>
                            <textarea
                              rows={3}
                              value={draft.internal_notes}
                              onChange={(e) =>
                                setFamilyDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: { ...draft, internal_notes: e.target.value },
                                }))
                              }
                              placeholder="Log callback status, eligibility screening, masked duty creation reference, interview status..."
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                            />
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={savingFamilyId === item.id}
                              onClick={() => void handleSaveFamily(item.id, item.enquiry_ref)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-xs font-bold text-white hover:bg-[#0F487D] disabled:opacity-60"
                            >
                              {savingFamilyId === item.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Save className="h-3.5 w-3.5" />
                              )}
                              Save Update
                            </button>
                          </div>
                        </div>
                      </div>
                    </SurfaceCard>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =====================================================================
            TAB 3: DPDP PRIVACY REQUESTS & GRIEVANCE REDRESSAL QUEUE
        ===================================================================== */}
        {activeTab === 'privacy' && (
          <div className="space-y-5">
            <InlineNotice tone="info" title="Privacy Requests & Grievance Governance">
              Track and resolve nurse Data Access, Correction, Consent Restriction, Account Deletion, and Privacy Grievance tickets. Every status update notifies the user and writes an immutable entry to the Admin audit trail.
            </InlineNotice>

            <SurfaceCard className="p-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={privacySearch}
                    onChange={(e) => setPrivacySearch(e.target.value)}
                    placeholder="Search PRV ref, nurse name, email, subject..."
                    className="h-10 w-full rounded-lg border border-[#DCE8DF] bg-white pr-3 pl-9 text-sm text-[#29332D] focus:border-[#214C38] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-4">
                  <select
                    value={privacyTypeFilter}
                    onChange={(e) => setPrivacyTypeFilter(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#DCE8DF] bg-white px-3 text-sm text-[#29332D]"
                  >
                    <option value="All">All Request Types</option>
                    {PRIVACY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <select
                    value={privacyStatusFilter}
                    onChange={(e) => setPrivacyStatusFilter(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#DCE8DF] bg-white px-3 text-sm text-[#29332D]"
                  >
                    <option value="All">All Statuses</option>
                    {PRIVACY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </SurfaceCard>

            {privacyLoading ? (
              <div className="flex h-40 items-center justify-center gap-2 text-sm text-[#5A6C62]">
                <Loader2 className="h-4 w-4 animate-spin text-[#214C38]" /> Loading privacy & grievance requests...
              </div>
            ) : privacyList.length === 0 ? (
              <SurfaceCard className="p-8 text-center text-sm text-[#5A6C62]">
                No privacy or grievance requests match the current filter.
              </SurfaceCard>
            ) : (
              <div className="space-y-4">
                {privacyList.map((item) => {
                  const draft = privacyDrafts[item.id] || {
                    status: item.status,
                    admin_response: item.admin_response || '',
                  };
                  return (
                    <SurfaceCard key={item.id} className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF2EE] pb-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#214C38]">{item.request_ref}</span>
                            <StatusBadge status={item.status} />
                            <span className="rounded-md border border-[#DCE8DF] bg-[#F8F7F1] px-2 py-0.5 text-xs font-semibold text-[#29332D]">
                              {item.request_type}
                            </span>
                          </div>
                          <h3 className="mt-1.5 text-base font-bold text-[#29332D]">{item.subject}</h3>
                          <p className="mt-1 text-xs text-[#5A6C62]">
                            Submitted by <strong>{item.user_name}</strong> ({item.user_email} • {item.user_mobile}) on{' '}
                            {String(item.created_at || '').slice(0, 16)}
                          </p>
                        </div>
                        {item.handler_name && (
                          <span className="text-xs text-[#5A6C62]">Last handled by: {item.handler_name}</span>
                        )}
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3.5 text-xs text-[#4A5A52] lg:col-span-5">
                          <p className="font-semibold text-[#29332D]">User Request / Grievance Details</p>
                          <p className="mt-1 whitespace-pre-wrap leading-relaxed">{item.details}</p>
                        </div>

                        <div className="space-y-3 lg:col-span-7">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="block text-xs font-semibold text-[#29332D]">Resolution Status</label>
                              <select
                                value={draft.status}
                                onChange={(e) =>
                                  setPrivacyDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: { ...draft, status: e.target.value },
                                  }))
                                }
                                className="mt-1 h-9 w-full rounded-lg border border-[#D4E2D7] bg-white px-2.5 text-xs font-semibold text-[#29332D]"
                              >
                                {PRIVACY_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#29332D]">
                              Official Admin / Grievance Officer Response *
                            </label>
                            <textarea
                              rows={2}
                              value={draft.admin_response}
                              onChange={(e) =>
                                setPrivacyDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: { ...draft, admin_response: e.target.value },
                                }))
                              }
                              placeholder="Document action taken, verification check, or statutory retention note..."
                              className="mt-1 w-full rounded-lg border border-[#D4E2D7] bg-white p-2.5 text-xs text-[#29332D]"
                            />
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={savingPrivacyId === item.id}
                              onClick={() => void handleSavePrivacy(item.id, item.request_ref)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 text-xs font-bold text-white hover:bg-[#193B2B] disabled:opacity-60"
                            >
                              {savingPrivacyId === item.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Save className="h-3.5 w-3.5" />
                              )}
                              Save & Notify User
                            </button>
                          </div>
                        </div>
                      </div>
                    </SurfaceCard>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =====================================================================
            TAB 4: ADMIN DATA EXPORT, LIVE SQLITE BACKUPS & LEGAL CONFIG
        ===================================================================== */}
        {activeTab === 'system' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Sanitized Nurse Data Export */}
              <SurfaceCard className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-bold text-[#29332D]">
                      <Download className="h-4 w-4 text-[#214C38]" />
                      Sanitized Nurse Data Export
                    </h2>
                    <p className="mt-1 text-xs text-[#4A5A52]">
                      Export registered nurse profiles, verification statuses, police/badge state, and consent counts. Password hashes, OTPs, and session tokens are never exported. CSV values are formula-injection sanitized.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={downloadingKey === 'export-json'}
                    onClick={() =>
                      void triggerAuthenticatedDownload(
                        '/api/admin/system/export/nurses?format=json',
                        `mdk-nurses-export-${new Date().toISOString().slice(0, 10)}.json`,
                        'export-json'
                      )
                    }
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#214C38] px-4 text-xs font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60"
                  >
                    {downloadingKey === 'export-json' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileJson className="h-4 w-4" />
                    )}
                    Download JSON Export
                  </button>
                  <button
                    type="button"
                    disabled={downloadingKey === 'export-csv'}
                    onClick={() =>
                      void triggerAuthenticatedDownload(
                        '/api/admin/system/export/nurses?format=csv',
                        `mdk-nurses-export-${new Date().toISOString().slice(0, 10)}.csv`,
                        'export-csv'
                      )
                    }
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#214C38] bg-[#E4F1E7] px-4 text-xs font-semibold text-[#214C38] hover:bg-[#D5E9D9] disabled:opacity-60"
                  >
                    {downloadingKey === 'export-csv' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="h-4 w-4" />
                    )}
                    Download CSV Export
                  </button>
                </div>
              </SurfaceCard>

              {/* Live SQLite Database Backup Manager */}
              <SurfaceCard className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-bold text-[#29332D]">
                      <Database className="h-4 w-4 text-[#214C38]" />
                      Live SQLite Database Backups
                    </h2>
                    <p className="mt-1 text-xs text-[#4A5A52]">
                      Creates an online atomic snapshot in private server storage (<code className="font-mono">private_backups/</code>) using SQLite backup API without locking live traffic.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={creatingBackup}
                    onClick={() => void handleCreateBackup()}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#214C38] px-3.5 text-xs font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60"
                  >
                    {creatingBackup ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5" />}
                    Create Backup Now
                  </button>
                </div>

                {backupsLoading ? (
                  <div className="flex h-16 items-center justify-center gap-2 text-xs text-[#5A6C62]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#214C38]" /> Checking backups...
                  </div>
                ) : backups.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#D4E2D7] p-4 text-center text-xs text-[#5A6C62]">
                    No backups created yet. Click "Create Backup Now" to generate a downloadable SQLite snapshot.
                  </p>
                ) : (
                  <div className="max-h-48 divide-y divide-[#EDF2EE] overflow-y-auto rounded-xl border border-[#DCE8DF] bg-[#F8F7F1]">
                    {backups.map((b) => (
                      <div key={b.fileName} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-mono font-semibold text-[#29332D]">{b.fileName}</p>
                          <p className="text-[11px] text-[#5A6C62]">
                            {Math.max(1, Math.round((b.sizeBytes || 0) / 1024))} KB • {new Date(b.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={downloadingKey === b.fileName}
                          onClick={() =>
                            void triggerAuthenticatedDownload(
                              `/api/admin/system/backups/${encodeURIComponent(b.fileName)}`,
                              b.fileName,
                              b.fileName
                            )
                          }
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#214C38] bg-white px-2.5 text-[11px] font-semibold text-[#214C38] hover:bg-[#E4F1E7]"
                        >
                          {downloadingKey === b.fileName ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Download className="h-3 w-3" />
                          )}
                          Download
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            </div>

            {/* Configurable Legal & Commercial Placeholders Editor */}
            <SurfaceCard className="p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#29332D]">
                    <Scale className="h-4 w-4 text-[#214C38]" />
                    Legal & Commercial Placeholders (Public Legal Centre)
                  </h2>
                  <p className="mt-1 text-xs text-[#4A5A52]">
                    Update approved legal entity details, registered address, Grievance Officer contact, retention periods, and refund terms here once finalised with legal counsel. Changes publish immediately to <code className="font-mono">/legal</code>.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingLegal}
                  onClick={() => void handleSaveLegalConfig()}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 text-xs font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60"
                >
                  {savingLegal ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Legal Configuration
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {LEGAL_FIELD_LABELS.map((field) => (
                  <div key={field.key} className={field.multiline ? 'md:col-span-2' : ''}>
                    <label className="mb-1 block text-xs font-semibold text-[#29332D]">{field.label}</label>
                    {field.multiline ? (
                      <textarea
                        rows={2}
                        value={legalConfig[field.key] || ''}
                        onChange={(e) => setLegalConfig((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        className="w-full rounded-lg border border-[#D4E2D7] bg-white px-3 py-2 text-xs text-[#29332D] focus:border-[#214C38] focus:outline-none"
                      />
                    ) : (
                      <input
                        type="text"
                        value={legalConfig[field.key] || ''}
                        onChange={(e) => setLegalConfig((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        className="h-10 w-full rounded-lg border border-[#D4E2D7] bg-white px-3 text-xs text-[#29332D] focus:border-[#214C38] focus:outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            </SurfaceCard>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
