import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Gift,
  Loader2,
  Megaphone,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, ModalSheet, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { apiRequest, getAuthToken } from '@/lib/api';
import { useAuth } from '@/context/auth-context';

type NetworkTab = 'directory' | 'analytics' | 'rewards' | 'referrals' | 'engagement' | 'reliability';

const AVAILABILITY_OPTIONS = [
  'Available for Work',
  'Currently Working',
  'Available from Future Date',
  'Temporarily Unavailable',
];

const PROFILE_STATUS_OPTIONS = [
  'Draft',
  'Incomplete',
  'Submitted',
  'Under Review',
  'Correction Required',
  'Approved',
  'Rejected',
  'Suspended',
];

const VERIFICATION_OPTIONS = ['Not Verified', 'Pending Review', 'Partially Verified', 'Verified', 'Flagged'];

const RECRUITMENT_SOURCES = [
  'Direct Portal',
  'Nurse Referral',
  'Hospital / College Drive',
  'WhatsApp / Social',
  'Walk-in / Offline Camp',
  'Other',
];

const REWARD_CATEGORIES = [
  'Duty Reliability',
  'Verified Referral',
  'Learning Achievement',
  'Documentation Quality',
  'Special Recognition',
];

const LEARNING_CATEGORIES = [
  'Homecare Safety',
  'Infection Prevention',
  'Patient Handling',
  'Documentation Practices',
  'Professional Conduct',
  'Patient Privacy',
  'Care Handover',
];

const DEFAULT_REMINDER_TEMPLATES = [
  {
    id: 'complete_profile',
    label: 'Complete Profile',
    type: 'Reminder',
    audience: 'incomplete',
    title: 'Complete Your Nurse Profile for Verification',
    message:
      'Your Maruti Dreamkits Nurse Profile is incomplete. Complete your credentials, skills, and mandatory uploads so our Admin team can review your profile for free.',
    link: '/nurse/profile',
  },
  {
    id: 'upload_documents',
    label: 'Upload Missing Documents',
    type: 'Reminder',
    audience: 'incomplete',
    title: 'Upload Required Identity & Address Proofs',
    message:
      'Please upload your Government Photo ID and Current Address Proof in Documents & Verification to move forward with Admin approval.',
    link: '/nurse/documents',
  },
  {
    id: 'update_availability',
    label: 'Update Availability',
    type: 'Reminder',
    audience: 'approved',
    title: 'Keep Your Duty Availability Status Current',
    message:
      'Please review and confirm your latest shift availability, preferred localities, and earliest joining date so Admin can match you with suitable families.',
    link: '/nurse/availability',
  },
  {
    id: 'renew_documents',
    label: 'Renew Expiring Documents',
    type: 'Reminder',
    audience: 'approved',
    title: 'Check & Renew Expiring Registration / Proofs',
    message:
      'Please check your uploaded nursing council registration and ID documents in the portal and upload renewed copies if any document is nearing expiry.',
    link: '/nurse/documents',
  },
  {
    id: 'learning_module',
    label: 'Complete Learning Module',
    type: 'Learning',
    audience: 'all',
    title: 'New Short Practical Guides in Learning Centre',
    message:
      'Explore short 5–10 minute homecare guides in your Nurse Learning Centre covering safety, hygiene, documentation, and handover practices.',
    link: '/nurse/learning',
  },
  {
    id: 'rewards_announcement',
    label: 'DreamCare Rewards Announcement',
    type: 'Rewards',
    audience: 'approved',
    title: 'Bi-Monthly DreamCare Rewards Cycle Active',
    message:
      'Our bi-monthly DreamCare Rewards cycle is active. Verified referrals, learning completions, and reliable duty conduct are reviewed transparently by Admin.',
    link: '/nurse/rewards',
  },
  {
    id: 'reengage_inactive',
    label: 'Re-Engage Inactive Nurses',
    type: 'Reminder',
    audience: 'inactive_30d',
    title: 'We Missed You — Confirm Your Availability',
    message:
      'It has been over 30 days since your last update on the Maruti Dreamkits Nurse Portal. Sign in to refresh your availability and see new masked care opportunities.',
    link: '/nurse/availability',
  },
];

export function AdminNetworkPage() {
  const { user, meta } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState<NetworkTab>('directory');
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning' | 'error' | 'info'; text: string } | null>(null);

  // ---------------- TAB 1: CRM DIRECTORY ----------------
  const [nurses, setNurses] = useState<any[]>([]);
  const [totalAll, setTotalAll] = useState(0);
  const [duplicateAlerts, setDuplicateAlerts] = useState({ duplicateMobileCount: 0, duplicateEmailCount: 0 });
  const [dirLoading, setDirLoading] = useState(false);
  const [csvBusy, setCsvBusy] = useState(false);
  const [filters, setFilters] = useState({
    q: '',
    city: '',
    qualification: '',
    minExperience: '',
    specialty: '',
    verificationStatus: 'all',
    availabilityStatus: 'all',
    profileStatus: 'all',
    recruitmentSource: 'all',
    inactivityDays: '',
  });

  // CRM Notes modal
  const [notesNurse, setNotesNurse] = useState<any>(null);
  const [crmNotes, setCrmNotes] = useState<any[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [noteForm, setNoteForm] = useState({
    note_type: 'Internal Note',
    note: '',
    follow_up_date: '',
  });
  const [noteSaving, setNoteSaving] = useState(false);

  // ---------------- TAB 2: ANALYTICS ----------------
  const [analytics, setAnalytics] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [inactiveWindow, setInactiveWindow] = useState<'30' | '60'>('30');

  // ---------------- TAB 3: REWARDS ----------------
  const [rewardsData, setRewardsData] = useState<{ rules: any[]; cycles: any[]; ledger: any[] }>({
    rules: [],
    cycles: [],
    ledger: [],
  });
  const [rewardsLoading, setRewardsLoading] = useState(false);
  const [rewardStatusFilter, setRewardStatusFilter] = useState('all');
  const [editingRule, setEditingRule] = useState<any>(null);
  const [ruleBusy, setRuleBusy] = useState(false);
  const [newCycleOpen, setNewCycleOpen] = useState(false);
  const [cycleForm, setCycleForm] = useState({
    cycle_code: '',
    title: '',
    start_date: '',
    end_date: '',
    redemption_terms: '',
  });
  const [cycleBusy, setCycleBusy] = useState(false);
  const [newLedgerOpen, setNewLedgerOpen] = useState(false);
  const [ledgerForm, setLedgerForm] = useState({
    nurse_user_id: '',
    cycle_id: '',
    category: 'Duty Reliability',
    title: '',
    points: '50',
    reward_value_note: '',
    approval_status: 'Approved',
    admin_remarks: '',
  });
  const [ledgerBusy, setLedgerBusy] = useState(false);
  const [reviewEntry, setReviewEntry] = useState<any>(null);
  const [entryDecision, setEntryDecision] = useState({
    approval_status: 'Approved',
    points: '0',
    reward_value_note: '',
    admin_remarks: '',
    fulfilment_status: 'Pending',
    fulfilment_reference: '',
  });
  const [entryBusy, setEntryBusy] = useState(false);

  // ---------------- TAB 4: REFERRALS ----------------
  const [referrals, setReferrals] = useState<any[]>([]);
  const [referralsLoading, setReferralsLoading] = useState(false);
  const [reviewReferral, setReviewReferral] = useState<any>(null);
  const [refForm, setRefForm] = useState({
    eligibility_status: 'Eligible',
    admin_remarks: '',
    issue_reward_entry: true,
    points: '75',
  });
  const [refBusy, setRefBusy] = useState(false);

  // ---------------- TAB 5: ENGAGEMENT & LEARNING ----------------
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [learningModules, setLearningModules] = useState<any[]>([]);
  const [engLoading, setEngLoading] = useState(false);
  const [annForm, setAnnForm] = useState({
    title: '',
    message: '',
    announcement_type: 'Announcement',
    audience: 'all',
    city: '',
    specialty: '',
    link: '/nurse/notifications',
    respect_preferences: true,
  });
  const [annBusy, setAnnBusy] = useState(false);
  const [newModOpen, setNewModOpen] = useState(false);
  const [modForm, setModForm] = useState({
    category: 'Homecare Safety',
    title: '',
    summary: '',
    duration_mins: '6',
    points_eligible: '25',
    section_heading: 'Key Practical Protocol',
    section_body: '',
    quiz_q: '',
    opt0: '',
    opt1: '',
    opt2: '',
    correctIndex: '0',
  });
  const [modBusy, setModBusy] = useState(false);

  // ---------------- TAB 6: DUTY RELIABILITY ----------------
  const [reliabilityRecords, setReliabilityRecords] = useState<any[]>([]);
  const [relLoading, setRelLoading] = useState(false);
  const [editRel, setEditRel] = useState<any>(null);
  const [relForm, setRelForm] = useState({
    duty_accepted_on_time: 'Yes',
    attendance_status: 'Punctual',
    completion_status: 'In Progress',
    handover_status: 'Not Recorded',
    incidents_count: '0',
    incident_notes: '',
    verified_family_feedback: '',
    family_feedback_verified: false,
    admin_review_status: 'Verified',
    admin_remarks: '',
    dispute_status: 'None',
    dispute_resolution_notes: '',
  });
  const [relBusy, setRelBusy] = useState(false);

  // ---------------- LOADERS ----------------
  const buildFilterQuery = useCallback(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') params.set(k, v);
    });
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  }, [filters]);

  const loadDirectory = useCallback(async () => {
    setDirLoading(true);
    try {
      const res = await apiRequest(`/api/admin/network/nurses${buildFilterQuery()}`);
      setNurses(res.nurses || []);
      setTotalAll(res.totalAll || 0);
      setDuplicateAlerts(res.duplicateAlerts || { duplicateMobileCount: 0, duplicateEmailCount: 0 });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load nurse network directory.' });
    } finally {
      setDirLoading(false);
    }
  }, [buildFilterQuery]);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      const res = await apiRequest('/api/admin/network/analytics');
      setAnalytics(res);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load network analytics.' });
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  const loadRewards = useCallback(async () => {
    setRewardsLoading(true);
    try {
      const res = await apiRequest(`/api/admin/rewards?status=${encodeURIComponent(rewardStatusFilter)}`);
      setRewardsData({
        rules: res.rules || [],
        cycles: res.cycles || [],
        ledger: res.ledger || [],
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load DreamCare Rewards data.' });
    } finally {
      setRewardsLoading(false);
    }
  }, [rewardStatusFilter]);

  const loadReferrals = useCallback(async () => {
    setReferralsLoading(true);
    try {
      const res = await apiRequest('/api/admin/referrals');
      setReferrals(res.referrals || []);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load referral records.' });
    } finally {
      setReferralsLoading(false);
    }
  }, []);

  const loadEngagementAndLearning = useCallback(async () => {
    setEngLoading(true);
    try {
      const [annRes, modRes] = await Promise.all([
        apiRequest('/api/admin/engagement/announcements'),
        apiRequest('/api/admin/learning'),
      ]);
      setAnnouncements(annRes.announcements || []);
      setLearningModules(modRes.modules || []);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load engagement & learning modules.' });
    } finally {
      setEngLoading(false);
    }
  }, []);

  const loadReliability = useCallback(async () => {
    setRelLoading(true);
    try {
      const res = await apiRequest('/api/admin/reliability');
      setReliabilityRecords(res.records || []);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load duty reliability records.' });
    } finally {
      setRelLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'directory') void loadDirectory();
    if (tab === 'analytics') void loadAnalytics();
    if (tab === 'rewards') {
      void loadRewards();
      if (nurses.length === 0) void loadDirectory();
    }
    if (tab === 'referrals') void loadReferrals();
    if (tab === 'engagement') void loadEngagementAndLearning();
    if (tab === 'reliability') void loadReliability();
  }, [tab, loadDirectory, loadAnalytics, loadRewards, loadReferrals, loadEngagementAndLearning, loadReliability, nurses.length]);

  // ---------------- ACTIONS ----------------
  const handleCsvExport = async () => {
    if (!isAdmin) return;
    setCsvBusy(true);
    setNotice(null);
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const resp = await fetch(`/api/admin/network/export.csv${buildFilterQuery()}`, { headers });
      if (!resp.ok) throw new Error('Unable to export CSV. Please verify Admin permissions.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `maruti-dreamkits-nurse-network-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice({ tone: 'success', text: `Exported ${nurses.length} filtered nurse record(s) to CSV (logged in audit trail).` });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'CSV export failed.' });
    } finally {
      setCsvBusy(false);
    }
  };

  const openNotesModal = async (nurse: any) => {
    setNotesNurse(nurse);
    setNotesLoading(true);
    setCrmNotes([]);
    setNoteForm({ note_type: 'Internal Note', note: '', follow_up_date: '' });
    try {
      const res = await apiRequest(`/api/admin/network/nurses/${nurse.user_id}/notes`);
      setCrmNotes(res.notes || []);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load internal notes.' });
    } finally {
      setNotesLoading(false);
    }
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!notesNurse) return;
    setNoteSaving(true);
    try {
      await apiRequest(`/api/admin/network/nurses/${notesNurse.user_id}/notes`, {
        method: 'POST',
        body: noteForm,
      });
      setNoteForm({ note_type: 'Internal Note', note: '', follow_up_date: '' });
      const res = await apiRequest(`/api/admin/network/nurses/${notesNurse.user_id}/notes`);
      setCrmNotes(res.notes || []);
      void loadDirectory();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to save CRM note.' });
    } finally {
      setNoteSaving(false);
    }
  };

  const handleMarkNoteStatus = async (noteId: number, status: 'Open' | 'Completed' | 'Cancelled') => {
    if (!notesNurse) return;
    try {
      await apiRequest(`/api/admin/network/notes/${noteId}`, {
        method: 'PATCH',
        body: { follow_up_status: status },
      });
      const res = await apiRequest(`/api/admin/network/nurses/${notesNurse.user_id}/notes`);
      setCrmNotes(res.notes || []);
      void loadDirectory();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to update follow-up status.' });
    }
  };

  const handleSaveRule = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingRule) return;
    setRuleBusy(true);
    try {
      await apiRequest(`/api/admin/rewards/rules/${editingRule.id}`, {
        method: 'PUT',
        body: {
          title: editingRule.title,
          description: editingRule.description,
          default_points: Number(editingRule.default_points || 0),
          eligibility_criteria: editingRule.eligibility_criteria || '',
          is_active: Boolean(editingRule.is_active),
        },
      });
      setEditingRule(null);
      setNotice({ tone: 'success', text: 'DreamCare Rewards rule updated.' });
      await loadRewards();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to update reward rule.' });
    } finally {
      setRuleBusy(false);
    }
  };

  const handleCreateCycle = async (e: FormEvent) => {
    e.preventDefault();
    setCycleBusy(true);
    try {
      await apiRequest('/api/admin/rewards/cycles', {
        method: 'POST',
        body: cycleForm,
      });
      setNewCycleOpen(false);
      setCycleForm({ cycle_code: '', title: '', start_date: '', end_date: '', redemption_terms: '' });
      setNotice({ tone: 'success', text: 'New bi-monthly DreamCare Rewards cycle created.' });
      await loadRewards();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to create reward cycle.' });
    } finally {
      setCycleBusy(false);
    }
  };

  const handleUpdateCycleStatus = async (cycleId: number, status: string) => {
    try {
      await apiRequest(`/api/admin/rewards/cycles/${cycleId}`, {
        method: 'PATCH',
        body: { status },
      });
      setNotice({ tone: 'success', text: `Reward cycle status updated to "${status}".` });
      await loadRewards();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to update reward cycle.' });
    }
  };

  const handleCreateLedgerEntry = async (e: FormEvent) => {
    e.preventDefault();
    setLedgerBusy(true);
    try {
      await apiRequest('/api/admin/rewards/ledger', {
        method: 'POST',
        body: {
          nurse_user_id: Number(ledgerForm.nurse_user_id),
          cycle_id: ledgerForm.cycle_id ? Number(ledgerForm.cycle_id) : null,
          category: ledgerForm.category,
          title: ledgerForm.title,
          points: Number(ledgerForm.points || 0),
          reward_value_note: ledgerForm.reward_value_note,
          approval_status: ledgerForm.approval_status,
          admin_remarks: ledgerForm.admin_remarks,
        },
      });
      setNewLedgerOpen(false);
      setLedgerForm({
        nurse_user_id: '',
        cycle_id: '',
        category: 'Duty Reliability',
        title: '',
        points: '50',
        reward_value_note: '',
        approval_status: 'Approved',
        admin_remarks: '',
      });
      setNotice({ tone: 'success', text: 'DreamCare Rewards ledger entry recorded.' });
      await loadRewards();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to create reward entry.' });
    } finally {
      setLedgerBusy(false);
    }
  };

  const handleDecideEntry = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewEntry) return;
    setEntryBusy(true);
    try {
      await apiRequest(`/api/admin/rewards/ledger/${reviewEntry.id}`, {
        method: 'PATCH',
        body: {
          approval_status: entryDecision.approval_status,
          points: Number(entryDecision.points || 0),
          reward_value_note: entryDecision.reward_value_note,
          admin_remarks: entryDecision.admin_remarks,
          fulfilment_status: entryDecision.fulfilment_status,
          fulfilment_reference: entryDecision.fulfilment_reference,
        },
      });
      setReviewEntry(null);
      setNotice({ tone: 'success', text: 'Reward ledger entry reviewed and logged.' });
      await loadRewards();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to review reward entry.' });
    } finally {
      setEntryBusy(false);
    }
  };

  const handleReviewReferral = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewReferral) return;
    setRefBusy(true);
    try {
      await apiRequest(`/api/admin/referrals/${reviewReferral.id}/review`, {
        method: 'PATCH',
        body: {
          eligibility_status: refForm.eligibility_status,
          admin_remarks: refForm.admin_remarks,
          issue_reward_entry: refForm.eligibility_status === 'Eligible' && refForm.issue_reward_entry,
          points: Number(refForm.points || 75),
        },
      });
      setReviewReferral(null);
      setNotice({ tone: 'success', text: 'Referral eligibility review saved.' });
      await loadReferrals();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to review referral.' });
    } finally {
      setRefBusy(false);
    }
  };

  const handleSendAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setAnnBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest('/api/admin/engagement/announcements', {
        method: 'POST',
        body: annForm,
      });
      setNotice({ tone: 'success', text: res.message || 'Targeted alert sent.' });
      setAnnForm({
        title: '',
        message: '',
        announcement_type: 'Announcement',
        audience: 'all',
        city: '',
        specialty: '',
        link: '/nurse/notifications',
        respect_preferences: true,
      });
      await loadEngagementAndLearning();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to send targeted announcement.' });
    } finally {
      setAnnBusy(false);
    }
  };

  const handleCreateModule = async (e: FormEvent) => {
    e.preventDefault();
    setModBusy(true);
    try {
      const options = [modForm.opt0, modForm.opt1, modForm.opt2].map((o) => o.trim()).filter(Boolean);
      await apiRequest('/api/admin/learning/modules', {
        method: 'POST',
        body: {
          category: modForm.category,
          title: modForm.title,
          summary: modForm.summary,
          duration_mins: Number(modForm.duration_mins || 6),
          points_eligible: Number(modForm.points_eligible || 25),
          content_sections: [{ heading: modForm.section_heading, body: modForm.section_body }],
          quiz_questions: [
            {
              q: modForm.quiz_q,
              options,
              correctIndex: Number(modForm.correctIndex || 0),
            },
          ],
        },
      });
      setNewModOpen(false);
      setModForm({
        category: 'Homecare Safety',
        title: '',
        summary: '',
        duration_mins: '6',
        points_eligible: '25',
        section_heading: 'Key Practical Protocol',
        section_body: '',
        quiz_q: '',
        opt0: '',
        opt1: '',
        opt2: '',
        correctIndex: '0',
      });
      setNotice({ tone: 'success', text: 'New Learning Centre guide published to Nurse Portal.' });
      await loadEngagementAndLearning();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to publish learning module.' });
    } finally {
      setModBusy(false);
    }
  };

  const openReliabilityModal = (rec: any) => {
    setEditRel(rec);
    setRelForm({
      duty_accepted_on_time: rec.duty_accepted_on_time || 'Yes',
      attendance_status: rec.attendance_status || 'Punctual',
      completion_status: rec.completion_status || 'In Progress',
      handover_status: rec.handover_status || 'Not Recorded',
      incidents_count: String(rec.incidents_count ?? 0),
      incident_notes: rec.incident_notes || '',
      verified_family_feedback: rec.verified_family_feedback || '',
      family_feedback_verified: Boolean(rec.family_feedback_verified),
      admin_review_status: rec.dispute_status === 'Disputed' ? 'Corrected' : rec.admin_review_status || 'Verified',
      admin_remarks: rec.admin_remarks || '',
      dispute_status: rec.dispute_status === 'Disputed' ? 'Resolved - Updated' : rec.dispute_status || 'None',
      dispute_resolution_notes: rec.dispute_resolution_notes || '',
    });
  };

  const handleSaveReliability = async (e: FormEvent) => {
    e.preventDefault();
    if (!editRel) return;
    setRelBusy(true);
    try {
      await apiRequest(`/api/admin/reliability/${editRel.assignment_id}`, {
        method: 'PUT',
        body: {
          ...relForm,
          incidents_count: Number(relForm.incidents_count || 0),
        },
      });
      setEditRel(null);
      setNotice({ tone: 'success', text: `Duty reliability record updated for ${editRel.assignment_ref}.` });
      await loadReliability();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to save reliability record.' });
    } finally {
      setRelBusy(false);
    }
  };

  const tabs: { id: NetworkTab; label: string; icon: any }[] = [
    { id: 'directory', label: 'Nurse CRM Directory', icon: Users },
    { id: 'analytics', label: 'Network Analytics', icon: BarChart3 },
    { id: 'rewards', label: 'DreamCare Rewards', icon: Gift },
    { id: 'referrals', label: 'Referrals', icon: Share2 },
    { id: 'engagement', label: 'Engagement & Learning', icon: Megaphone },
    { id: 'reliability', label: 'Duty Reliability', icon: ShieldCheck },
  ];

  const skillCatalog = meta?.skills || [];

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <SectionHeader
          title="Nurse Network CRM, Rewards & Retention"
          subtitle="Central searchable nurse directory, real-time availability, DreamCare Rewards cycles, verified referrals, targeted engagement, and fair reliability oversight."
          action={
            <div className="flex items-center gap-2">
              {tab === 'directory' && isAdmin && (
                <button
                  type="button"
                  disabled={csvBusy}
                  onClick={() => void handleCsvExport()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#214C38] px-3.5 text-xs font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
                >
                  {csvBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  Export CSV ({nurses.length})
                </button>
              )}
              <Link
                href="/admin/dashboard"
                className="inline-flex h-9 items-center rounded-xl border border-[#DCE6DE] bg-white px-3 text-xs font-semibold text-[#29332D] hover:bg-[#F8F7F1]"
              >
                Admin Overview
              </Link>
            </div>
          }
        />

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {!isAdmin && (
          <InlineNotice tone="info" title="Clinical Reviewer Read-Only View">
            You can inspect the Nurse Network CRM, analytics, rewards ledger, referrals, and reliability records. Administrative exports, CRM edits, and reward approvals require an Admin account.
          </InlineNotice>
        )}

        {/* Section Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-[#DCE6DE] pb-3">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setNotice(null);
                  setTab(t.id);
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#214C38] bg-[#214C38] text-white'
                    : 'border-[#DCE6DE] bg-white text-[#4C5D53] hover:bg-[#E4F1E7]/50 hover:text-[#214C38]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* ================================================================= */}
        {/* TAB 1: NURSE CRM DIRECTORY                                        */}
        {/* ================================================================= */}
        {tab === 'directory' && (
          <div className="space-y-4">
            {(duplicateAlerts.duplicateMobileCount > 0 || duplicateAlerts.duplicateEmailCount > 0) && (
              <InlineNotice tone="warning" title="Duplicate Contact Detection Alert">
                Detected {duplicateAlerts.duplicateMobileCount} record(s) sharing a mobile number and{' '}
                {duplicateAlerts.duplicateEmailCount} record(s) sharing an email address. Flagged profiles are marked below for Admin verification.
              </InlineNotice>
            )}

            <SurfaceCard className="p-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                <div className="relative lg:col-span-2">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8EAA91]" />
                  <input
                    type="text"
                    value={filters.q}
                    onChange={(e) => setFilters({ ...filters, q: e.target.value })}
                    placeholder="Search Nurse ID, name, mobile, email..."
                    className="h-9 w-full rounded-xl border border-[#DCE6DE] bg-white pl-9 pr-3 text-xs focus:border-[#214C38] focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={filters.city}
                  onChange={(e) => setFilters({ ...filters, city: e.target.value })}
                  placeholder="City or Locality"
                  className="h-9 rounded-xl border border-[#DCE6DE] bg-white px-3 text-xs focus:border-[#214C38] focus:outline-none"
                />
                <input
                  type="text"
                  value={filters.qualification}
                  onChange={(e) => setFilters({ ...filters, qualification: e.target.value })}
                  placeholder="Qualification (e.g., B.Sc, GNM)"
                  className="h-9 rounded-xl border border-[#DCE6DE] bg-white px-3 text-xs focus:border-[#214C38] focus:outline-none"
                />
                <input
                  type="number"
                  min={0}
                  value={filters.minExperience}
                  onChange={(e) => setFilters({ ...filters, minExperience: e.target.value })}
                  placeholder="Min Experience (yrs)"
                  className="h-9 rounded-xl border border-[#DCE6DE] bg-white px-3 text-xs focus:border-[#214C38] focus:outline-none"
                />

                <select
                  value={filters.specialty}
                  onChange={(e) => setFilters({ ...filters, specialty: e.target.value })}
                  className="h-9 rounded-xl border border-[#DCE6DE] bg-white px-2.5 text-xs"
                >
                  <option value="">All Specialties</option>
                  {skillCatalog.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <select
                  value={filters.availabilityStatus}
                  onChange={(e) => setFilters({ ...filters, availabilityStatus: e.target.value })}
                  className="h-9 rounded-xl border border-[#DCE6DE] bg-white px-2.5 text-xs"
                >
                  <option value="all">All Availability</option>
                  {AVAILABILITY_OPTIONS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <select
                  value={filters.profileStatus}
                  onChange={(e) => setFilters({ ...filters, profileStatus: e.target.value })}
                  className="h-9 rounded-xl border border-[#DCE6DE] bg-white px-2.5 text-xs"
                >
                  <option value="all">All Profile Statuses</option>
                  {PROFILE_STATUS_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <select
                  value={filters.verificationStatus}
                  onChange={(e) => setFilters({ ...filters, verificationStatus: e.target.value })}
                  className="h-9 rounded-xl border border-[#DCE6DE] bg-white px-2.5 text-xs"
                >
                  <option value="all">All Verification</option>
                  {VERIFICATION_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <select
                  value={filters.inactivityDays}
                  onChange={(e) => setFilters({ ...filters, inactivityDays: e.target.value })}
                  className="h-9 rounded-xl border border-[#DCE6DE] bg-white px-2.5 text-xs"
                >
                  <option value="">All Activity Windows</option>
                  <option value="30">Inactive 30+ Days</option>
                  <option value="60">Inactive 60+ Days</option>
                </select>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4C5D53]">
                <span>
                  Showing <strong className="text-[#214C38]">{nurses.length}</strong> of {totalAll} registered nurses
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={filters.recruitmentSource}
                    onChange={(e) => setFilters({ ...filters, recruitmentSource: e.target.value })}
                    className="h-8 rounded-lg border border-[#DCE6DE] bg-white px-2 text-xs"
                  >
                    <option value="all">All Sources</option>
                    {RECRUITMENT_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void loadDirectory()}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#214C38] px-3 font-semibold text-white hover:bg-[#193B2B] cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" /> Apply
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFilters({
                        q: '',
                        city: '',
                        qualification: '',
                        minExperience: '',
                        specialty: '',
                        verificationStatus: 'all',
                        availabilityStatus: 'all',
                        profileStatus: 'all',
                        recruitmentSource: 'all',
                        inactivityDays: '',
                      })
                    }
                    className="h-8 rounded-lg border border-[#DCE6DE] bg-white px-2.5 font-semibold text-[#4C5D53] hover:bg-[#F8F7F1] cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </SurfaceCard>

            {dirLoading ? (
              <div className="flex h-40 items-center justify-center gap-2 text-sm text-[#4C5D53]">
                <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" /> Loading nurse network directory...
              </div>
            ) : nurses.length === 0 ? (
              <SurfaceCard className="p-8 text-center text-xs text-[#4C5D53]">
                No nurses match the selected CRM filters.
              </SurfaceCard>
            ) : (
              <SurfaceCard className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-xs">
                  <thead className="border-b border-[#DCE6DE] bg-[#F8F7F1] text-[11px] font-bold uppercase tracking-wider text-[#4C5D53]">
                    <tr>
                      <th className="px-4 py-3">Nurse / ID</th>
                      <th className="px-4 py-3">Location & Contact</th>
                      <th className="px-4 py-3">Credentials & Skills</th>
                      <th className="px-4 py-3">Profile & Verification</th>
                      <th className="px-4 py-3">Availability</th>
                      <th className="px-4 py-3">Activity & Source</th>
                      <th className="px-4 py-3 text-right">CRM Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {nurses.map((n) => (
                      <tr key={n.user_id} className="hover:bg-[#F8F7F1]/70">
                        <td className="px-4 py-3 align-top">
                          <p className="font-mono text-[11px] font-bold text-[#214C38]">{n.nurse_id}</p>
                          <p className="mt-0.5 font-bold text-[#29332D]">{n.full_name}</p>
                          {(n.duplicate_mobile || n.duplicate_email) && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                              <AlertTriangle className="h-3 w-3" />
                              Duplicate {n.duplicate_mobile ? 'Mobile' : 'Email'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top text-[#4C5D53]">
                          <p className="font-semibold text-[#29332D]">{n.mobile || '—'}</p>
                          <p className="truncate max-w-[180px]">{n.email}</p>
                          <p className="mt-0.5 text-[11px]">
                            {[n.locality, n.city].filter(Boolean).join(', ') || 'Location not set'}
                          </p>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <p className="font-semibold text-[#29332D]">
                            {n.qualification || 'Not specified'} • {n.experience_years} yr(s)
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {(n.specialties || []).slice(0, 3).map((s: string) => (
                              <span
                                key={s}
                                className="rounded bg-[#E4F1E7] px-1.5 py-0.5 text-[10px] font-semibold text-[#214C38]"
                              >
                                {s}
                              </span>
                            ))}
                            {(n.specialties || []).length > 3 && (
                              <span className="text-[10px] text-[#5A6C62]">+{n.specialties.length - 3}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={n.application_status} />
                            <StatusBadge status={n.verification_status} />
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <StatusBadge status={n.availability_status} />
                          <p className="mt-1 text-[11px] text-[#4C5D53]">
                            {n.shift_timing_pref} • {n.duty_hours_pref}
                          </p>
                          {n.earliest_joining_date && (
                            <p className="text-[10px] text-[#214C38]">From: {n.earliest_joining_date}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top text-[11px] text-[#4C5D53]">
                          <p>Reg: {n.registered_at ? new Date(n.registered_at).toLocaleDateString() : '—'}</p>
                          <p className={n.inactive_days >= 30 ? 'font-bold text-amber-700' : ''}>
                            Active: {n.inactive_days === 0 ? 'Today' : `${n.inactive_days}d ago`}
                          </p>
                          <p className="text-[10px] text-[#5A6C62]">{n.recruitment_source}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-right">
                          <div className="flex flex-col items-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void openNotesModal(n)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE6DE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#214C38] hover:bg-[#E4F1E7] cursor-pointer"
                            >
                              <MessageSquarePlus className="h-3.5 w-3.5" />
                              Notes ({n.notes_count})
                              {n.open_followups_count > 0 && (
                                <span className="rounded bg-amber-100 px-1 text-[10px] text-amber-800">
                                  {n.open_followups_count} due
                                </span>
                              )}
                            </button>
                            <Link
                              href={`/admin/applications/${n.user_id}`}
                              className="text-[11px] font-semibold text-[#214C38] hover:underline"
                            >
                              Open Dossier →
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SurfaceCard>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: NETWORK ANALYTICS & INACTIVITY                             */}
        {/* ================================================================= */}
        {tab === 'analytics' && (
          <div className="space-y-5">
            {analyticsLoading || !analytics ? (
              <div className="flex h-48 items-center justify-center gap-2 text-sm text-[#4C5D53]">
                <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" /> Computing network metrics...
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {[
                    { label: 'Total Registered', value: analytics.metrics.totalRegistered, sub: 'All nurse accounts' },
                    { label: 'Approved Nurses', value: analytics.metrics.approvedNurses, sub: 'Cleared by Admin' },
                    { label: 'Avg Profile Completion', value: `${analytics.metrics.profileCompletionRate}%`, sub: 'Form completeness' },
                    { label: 'Currently Available', value: analytics.metrics.currentlyAvailable, sub: 'Marked Available for Work' },
                    { label: 'Active (<30d)', value: analytics.metrics.activeNurses, sub: `${analytics.metrics.inactive30Count} inactive 30d+` },
                    { label: 'Referral Signups', value: analytics.metrics.referralRegistrations, sub: `${analytics.metrics.eligibleReferrals} verified eligible` },
                    { label: 'Learning Passes', value: analytics.metrics.learningCompletions, sub: `${analytics.metrics.learningUniqueNurses} unique nurse(s)` },
                    { label: 'Reward Ledger Entries', value: analytics.metrics.rewardEntriesTotal, sub: `${analytics.metrics.rewardPendingReview} pending review` },
                    { label: 'Approved Reward Pts', value: analytics.metrics.rewardApprovedPoints, sub: 'Across cycles' },
                    { label: 'Inactive 60+ Days', value: analytics.metrics.inactive60Count, sub: 'Re-engagement queue' },
                  ].map((m) => (
                    <SurfaceCard key={m.label} className="p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A6C62]">{m.label}</p>
                      <p className="mt-1 font-mono text-2xl font-extrabold text-[#214C38] tabular-nums">{m.value}</p>
                      <p className="mt-0.5 text-[11px] text-[#4C5D53]">{m.sub}</p>
                    </SurfaceCard>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <SurfaceCard className="p-5">
                    <h3 className="text-sm font-bold text-[#29332D]">Nurses by City</h3>
                    <div className="mt-3 space-y-2">
                      {(analytics.byCity || []).map((row: any) => (
                        <div key={row.city} className="flex items-center justify-between gap-3 text-xs">
                          <span className="font-semibold text-[#29332D]">{row.city}</span>
                          <div className="flex flex-1 items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EDF2EE]">
                              <div
                                className="h-full rounded-full bg-[#214C38]"
                                style={{
                                  width: `${Math.max(8, Math.round((row.count / Math.max(1, analytics.metrics.totalRegistered)) * 100))}%`,
                                }}
                              />
                            </div>
                            <span className="w-8 text-right font-mono font-bold text-[#214C38]">{row.count}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </SurfaceCard>

                  <SurfaceCard className="p-5">
                    <h3 className="text-sm font-bold text-[#29332D]">Nurses by Clinical Specialty</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(analytics.bySpecialty || []).length === 0 ? (
                        <p className="text-xs text-[#4C5D53]">No specialties declared yet.</p>
                      ) : (
                        analytics.bySpecialty.map((s: any) => (
                          <span
                            key={s.specialty}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] px-3 py-1.5 text-xs font-semibold text-[#29332D]"
                          >
                            {s.specialty}
                            <span className="rounded bg-[#E4F1E7] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#214C38]">
                              {s.count}
                            </span>
                          </span>
                        ))
                      )}
                    </div>
                  </SurfaceCard>
                </div>

                {/* Inactivity Filter & Follow-Up Workflow */}
                <SurfaceCard className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#29332D]">Inactive Nurse Retention Monitor</h3>
                      <p className="text-xs text-[#4C5D53]">
                        Identify nurses who have not logged in or updated availability in 30+ or 60+ days.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInactiveWindow('30')}
                        className={`h-8 rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                          inactiveWindow === '30' ? 'bg-[#214C38] text-white' : 'border border-[#DCE6DE] bg-white text-[#4C5D53]'
                        }`}
                      >
                        30+ Days ({analytics.inactiveNurses30?.length || 0})
                      </button>
                      <button
                        type="button"
                        onClick={() => setInactiveWindow('60')}
                        className={`h-8 rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                          inactiveWindow === '60' ? 'bg-[#214C38] text-white' : 'border border-[#DCE6DE] bg-white text-[#4C5D53]'
                        }`}
                      >
                        60+ Days ({analytics.inactiveNurses60?.length || 0})
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            const tpl = DEFAULT_REMINDER_TEMPLATES.find((t) => t.id === 'reengage_inactive')!;
                            setAnnForm({
                              title: tpl.title,
                              message: tpl.message,
                              announcement_type: 'Reminder',
                              audience: inactiveWindow === '60' ? 'inactive_60d' : 'inactive_30d',
                              city: '',
                              specialty: '',
                              link: tpl.link,
                              respect_preferences: true,
                            });
                            setTab('engagement');
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#E4F1E7] px-3 text-xs font-bold text-[#214C38] hover:bg-[#d5ead9] cursor-pointer"
                        >
                          <Megaphone className="h-3.5 w-3.5" /> Send Re-Engagement Reminder
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 divide-y divide-[#EDF2EE]">
                    {(inactiveWindow === '60' ? analytics.inactiveNurses60 : analytics.inactiveNurses30 || []).length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#4C5D53]">
                        No nurses in the {inactiveWindow}+ day inactivity window.
                      </p>
                    ) : (
                      (inactiveWindow === '60' ? analytics.inactiveNurses60 : analytics.inactiveNurses30).map((n: any) => (
                        <div key={n.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                          <div>
                            <p className="font-bold text-[#29332D]">
                              {n.full_name} <span className="font-mono text-[#214C38]">({n.nurse_id})</span>
                            </p>
                            <p className="text-[#4C5D53]">
                              {n.city || 'No city'} • {n.mobile} • Inactive for <strong>{n.inactive_days} days</strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={n.availability_status} />
                            <button
                              type="button"
                              onClick={() => void openNotesModal(n)}
                              className="rounded-lg border border-[#DCE6DE] bg-white px-2.5 py-1 font-semibold text-[#214C38] hover:bg-[#E4F1E7] cursor-pointer"
                            >
                              Log Follow-Up
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </SurfaceCard>
              </>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: DREAMCARE REWARDS                                          */}
        {/* ================================================================= */}
        {tab === 'rewards' && (
          <div className="space-y-5">
            <InlineNotice tone="info" title="DreamCare Rewards Governance">
              All reward cycles, points, and fulfilment records are Admin-reviewed and logged in the audit trail. Rewards recognize verified professional conduct, learning, and referrals—never unverified claims, unsafe conduct, or application spam.
            </InlineNotice>

            {rewardsLoading ? (
              <div className="flex h-40 items-center justify-center gap-2 text-sm text-[#4C5D53]">
                <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" /> Loading DreamCare Rewards...
              </div>
            ) : (
              <>
                {/* Bi-Monthly Cycles */}
                <SurfaceCard className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#29332D]">Bi-Monthly Reward Cycles</h3>
                      <p className="text-xs text-[#4C5D53]">Create, run, and publish verified cycle results.</p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setNewCycleOpen(true)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#214C38] px-3 text-xs font-semibold text-white hover:bg-[#193B2B] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> New Cycle
                      </button>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {rewardsData.cycles.map((c) => (
                      <div key={c.id} className="rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#214C38]">{c.cycle_code}</span>
                          <StatusBadge status={c.status} />
                        </div>
                        <p className="mt-1 font-bold text-[#29332D]">{c.title}</p>
                        <p className="text-[11px] text-[#4C5D53]">
                          {c.start_date} to {c.end_date}
                        </p>
                        <p className="mt-1.5 text-[11px] text-[#5A6C62]">{c.redemption_terms}</p>
                        {isAdmin && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {c.status !== 'Published' && (
                              <button
                                type="button"
                                onClick={() => void handleUpdateCycleStatus(c.id, 'Published')}
                                className="rounded-lg bg-[#214C38] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#193B2B] cursor-pointer"
                              >
                                Publish Results
                              </button>
                            )}
                            {c.status === 'Active' && (
                              <button
                                type="button"
                                onClick={() => void handleUpdateCycleStatus(c.id, 'Under Review')}
                                className="rounded-lg border border-[#DCE6DE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#29332D] cursor-pointer"
                              >
                                Move to Review
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </SurfaceCard>

                {/* Configurable Reward Rules */}
                <SurfaceCard className="p-5">
                  <h3 className="text-sm font-bold text-[#29332D]">Configurable Reward Categories & Rules</h3>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                    {rewardsData.rules.map((r) => (
                      <div key={r.id} className="rounded-xl border border-[#DCE6DE] bg-white p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#214C38]">{r.category}</span>
                          <span className="rounded bg-[#E4F1E7] px-2 py-0.5 font-mono font-bold text-[#214C38]">
                            {r.default_points} pts
                          </span>
                        </div>
                        <p className="mt-1 font-semibold text-[#29332D]">{r.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#4C5D53]">{r.description}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <StatusBadge status={r.is_active ? 'Active' : 'Closed'} />
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setEditingRule({ ...r, is_active: Boolean(r.is_active) })}
                              className="text-[11px] font-semibold text-[#214C38] hover:underline cursor-pointer"
                            >
                              Edit Rule
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </SurfaceCard>

                {/* Points & Rewards Ledger */}
                <SurfaceCard className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#29332D]">Rewards Ledger & Approval Queue</h3>
                      <p className="text-xs text-[#4C5D53]">Approve, reject, or record fulfilment with audit remarks.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={rewardStatusFilter}
                        onChange={(e) => setRewardStatusFilter(e.target.value)}
                        className="h-8 rounded-lg border border-[#DCE6DE] bg-white px-2.5 text-xs"
                      >
                        <option value="all">All Statuses</option>
                        <option value="Pending Review">Pending Review</option>
                        <option value="Approved">Approved</option>
                        <option value="Fulfilled">Fulfilled</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setNewLedgerOpen(true)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#214C38] px-3 text-xs font-semibold text-white hover:bg-[#193B2B] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Recognition
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-xs">
                      <thead className="border-b border-[#DCE6DE] bg-[#F8F7F1] text-[11px] font-bold uppercase text-[#4C5D53]">
                        <tr>
                          <th className="px-3 py-2.5">Nurse</th>
                          <th className="px-3 py-2.5">Category & Activity</th>
                          <th className="px-3 py-2.5">Points</th>
                          <th className="px-3 py-2.5">Status & Fulfilment</th>
                          <th className="px-3 py-2.5">Admin Remarks</th>
                          <th className="px-3 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2EE]">
                        {rewardsData.ledger.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-6 text-center text-[#4C5D53]">
                              No reward entries found for this filter.
                            </td>
                          </tr>
                        ) : (
                          rewardsData.ledger.map((item) => (
                            <tr key={item.id}>
                              <td className="px-3 py-2.5">
                                <p className="font-bold text-[#29332D]">{item.nurse_name}</p>
                                <p className="font-mono text-[10px] text-[#4C5D53]">{item.nurse_id || `#${item.nurse_user_id}`}</p>
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="rounded bg-[#E4F1E7] px-1.5 py-0.5 text-[10px] font-bold text-[#214C38]">
                                  {item.category}
                                </span>
                                <p className="mt-0.5 font-semibold text-[#29332D]">{item.title}</p>
                                {item.cycle_code && <p className="text-[10px] text-[#5A6C62]">{item.cycle_code}</p>}
                              </td>
                              <td className="px-3 py-2.5 font-mono font-bold text-[#214C38]">{item.points} pts</td>
                              <td className="px-3 py-2.5">
                                <div className="flex flex-col items-start gap-1">
                                  <StatusBadge status={item.approval_status} />
                                  <span className="text-[10px] text-[#4C5D53]">
                                    Fulfilment: {item.fulfilment_status}
                                    {item.fulfilment_reference ? ` (${item.fulfilment_reference})` : ''}
                                  </span>
                                </div>
                              </td>
                              <td className="px-3 py-2.5 max-w-[200px] text-[11px] text-[#4C5D53]">
                                {item.admin_remarks || '—'}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReviewEntry(item);
                                      setEntryDecision({
                                        approval_status: item.approval_status === 'Pending Review' ? 'Approved' : item.approval_status,
                                        points: String(item.points ?? 0),
                                        reward_value_note: item.reward_value_note || '',
                                        admin_remarks: item.admin_remarks || '',
                                        fulfilment_status: item.fulfilment_status || 'Pending',
                                        fulfilment_reference: item.fulfilment_reference || '',
                                      });
                                    }}
                                    className="rounded-lg border border-[#DCE6DE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#214C38] hover:bg-[#E4F1E7] cursor-pointer"
                                  >
                                    Review
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </SurfaceCard>
              </>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: NURSE REFERRALS                                            */}
        {/* ================================================================= */}
        {tab === 'referrals' && (
          <SurfaceCard className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#29332D]">Nurse Referral Pipeline & Eligibility Verification</h3>
                <p className="text-xs text-[#4C5D53]">
                  Self-referrals and duplicate accounts are automatically blocked. Admin verifies eligibility before issuing DreamCare Rewards points.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadReferrals()}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE6DE] bg-white px-3 text-xs font-semibold text-[#214C38] hover:bg-[#F8F7F1] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>

            {referralsLoading ? (
              <div className="flex h-36 items-center justify-center gap-2 text-xs text-[#4C5D53]">
                <Loader2 className="h-4 w-4 animate-spin text-[#214C38]" /> Loading referrals...
              </div>
            ) : referrals.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#4C5D53]">
                No nurse referrals tracked yet. Approved nurses can share their referral link from the Referrals tab.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-[#DCE6DE] bg-[#F8F7F1] text-[11px] font-bold uppercase text-[#4C5D53]">
                    <tr>
                      <th className="px-3 py-2.5">Referrer</th>
                      <th className="px-3 py-2.5">Referred Nurse</th>
                      <th className="px-3 py-2.5">Profile Progress</th>
                      <th className="px-3 py-2.5">Eligibility</th>
                      <th className="px-3 py-2.5">Reward Status</th>
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {referrals.map((r) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2.5">
                          <p className="font-bold text-[#29332D]">{r.referrer_name}</p>
                          <p className="font-mono text-[10px] text-[#214C38]">{r.referral_code_used}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-bold text-[#29332D]">{r.referred_name}</p>
                          <p className="text-[11px] text-[#4C5D53]">
                            {r.referred_city || 'City N/A'} • Joined {new Date(r.referred_registered_at).toLocaleDateString()}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-mono font-bold text-[#214C38]">{r.referred_profile_completion}% complete</p>
                          <div className="mt-1">
                            <StatusBadge status={r.referred_approval_status || 'Draft'} />
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={r.eligibility_status} />
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={r.reward_status} />
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewReferral(r);
                                setRefForm({
                                  eligibility_status: r.eligibility_status === 'Pending Review' ? 'Eligible' : r.eligibility_status,
                                  admin_remarks: r.admin_remarks || '',
                                  issue_reward_entry: !r.reward_ledger_id,
                                  points: '75',
                                });
                              }}
                              className="rounded-lg bg-[#214C38] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#193B2B] cursor-pointer"
                            >
                              Verify
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SurfaceCard>
        )}

        {/* ================================================================= */}
        {/* TAB 5: ENGAGEMENT CENTRE & LEARNING MODULES                       */}
        {/* ================================================================= */}
        {tab === 'engagement' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Targeted Announcements & Reminders */}
            <div className="space-y-4 lg:col-span-7">
              <SurfaceCard className="p-5">
                <h3 className="text-sm font-bold text-[#29332D]">Nurse Engagement & Targeted Reminders</h3>
                <p className="mt-0.5 text-xs text-[#4C5D53]">
                  Send segmented alerts to nurses. Respects each nurse&apos;s optional communication consent automatically.
                </p>

                {isAdmin ? (
                  <>
                    <div className="mt-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A6C62]">Quick Reminder Templates</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {DEFAULT_REMINDER_TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() =>
                              setAnnForm({
                                title: tpl.title,
                                message: tpl.message,
                                announcement_type: tpl.type,
                                audience: tpl.audience,
                                city: '',
                                specialty: '',
                                link: tpl.link,
                                respect_preferences: true,
                              })
                            }
                            className="rounded-lg border border-[#DCE6DE] bg-[#F8F7F1] px-2.5 py-1 text-[11px] font-semibold text-[#214C38] hover:bg-[#E4F1E7] cursor-pointer"
                          >
                            {tpl.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <form onSubmit={(e) => void handleSendAnnouncement(e)} className="mt-4 space-y-3">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#29332D]">Target Audience</label>
                          <select
                            value={annForm.audience}
                            onChange={(e) => setAnnForm({ ...annForm, audience: e.target.value })}
                            className="h-9 w-full rounded-xl border border-[#DCE6DE] bg-white px-3 text-xs"
                          >
                            <option value="all">All Registered Nurses</option>
                            <option value="approved">Approved Nurses Only</option>
                            <option value="available">Currently Available Nurses</option>
                            <option value="incomplete">Incomplete / Pending Profiles</option>
                            <option value="city">Nurses in a Specific City</option>
                            <option value="specialty">Nurses with a Specific Specialty</option>
                            <option value="inactive_30d">Inactive 30+ Days</option>
                            <option value="inactive_60d">Inactive 60+ Days</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#29332D]">Alert Type</label>
                          <select
                            value={annForm.announcement_type}
                            onChange={(e) => setAnnForm({ ...annForm, announcement_type: e.target.value })}
                            className="h-9 w-full rounded-xl border border-[#DCE6DE] bg-white px-3 text-xs"
                          >
                            <option value="Announcement">Announcement</option>
                            <option value="Reminder">Reminder</option>
                            <option value="Learning">Learning Update</option>
                            <option value="Rewards">DreamCare Rewards</option>
                            <option value="Compliance">Compliance Notice</option>
                          </select>
                        </div>
                      </div>

                      {annForm.audience === 'city' && (
                        <input
                          type="text"
                          required
                          value={annForm.city}
                          onChange={(e) => setAnnForm({ ...annForm, city: e.target.value })}
                          placeholder="Enter city name (e.g., Delhi, Noida, Gurugram)"
                          className="h-9 w-full rounded-xl border border-[#DCE6DE] px-3 text-xs"
                        />
                      )}
                      {annForm.audience === 'specialty' && (
                        <input
                          type="text"
                          required
                          value={annForm.specialty}
                          onChange={(e) => setAnnForm({ ...annForm, specialty: e.target.value })}
                          placeholder="Enter specialty keyword (e.g., Stroke, Elderly, ICU)"
                          className="h-9 w-full rounded-xl border border-[#DCE6DE] px-3 text-xs"
                        />
                      )}

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#29332D]">Title *</label>
                        <input
                          type="text"
                          required
                          value={annForm.title}
                          onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                          className="h-9 w-full rounded-xl border border-[#DCE6DE] px-3 text-xs"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#29332D]">Message *</label>
                        <textarea
                          rows={3}
                          required
                          value={annForm.message}
                          onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
                          className="w-full rounded-xl border border-[#DCE6DE] px-3 py-2 text-xs"
                        />
                      </div>

                      <label className="flex items-center gap-2 text-xs text-[#4C5D53]">
                        <input
                          type="checkbox"
                          checked={annForm.respect_preferences}
                          onChange={(e) => setAnnForm({ ...annForm, respect_preferences: e.target.checked })}
                          className="rounded border-[#DCE6DE]"
                        />
                        Respect nurse optional communication preferences (skip nurses who opted out)
                      </label>

                      <button
                        type="submit"
                        disabled={annBusy}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
                      >
                        {annBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Megaphone className="h-3.5 w-3.5" />}
                        Send Targeted Alert
                      </button>
                    </form>
                  </>
                ) : (
                  <p className="mt-3 text-xs text-[#4C5D53]">Only Admin users can send targeted network announcements.</p>
                )}
              </SurfaceCard>

              <SurfaceCard className="p-5">
                <h3 className="text-sm font-bold text-[#29332D]">Recent Delivery Log ({announcements.length})</h3>
                {engLoading ? (
                  <p className="mt-3 text-xs text-[#4C5D53]">Loading...</p>
                ) : announcements.length === 0 ? (
                  <p className="mt-3 text-xs text-[#4C5D53]">No targeted announcements sent yet.</p>
                ) : (
                  <div className="mt-3 divide-y divide-[#EDF2EE]">
                    {announcements.map((a) => (
                      <div key={a.id} className="py-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#29332D]">{a.title}</span>
                          <span className="rounded bg-[#E4F1E7] px-2 py-0.5 text-[10px] font-bold text-[#214C38]">
                            {a.announcement_type}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[#4C5D53]">{a.message}</p>
                        <p className="mt-1 text-[10px] text-[#5A6C62]">
                          Audience: <strong>{a.audience_filter?.audience || 'all'}</strong> • Delivered: {a.recipient_count}
                          {a.skipped_opt_out_count > 0 ? ` • Opt-out skipped: ${a.skipped_opt_out_count}` : ''} •{' '}
                          {new Date(a.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            </div>

            {/* Learning Centre Modules */}
            <div className="space-y-4 lg:col-span-5">
              <SurfaceCard className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#29332D]">Learning Centre Modules ({learningModules.length})</h3>
                    <p className="text-xs text-[#4C5D53]">Short practical refreshers (distinct from clinical certification).</p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setNewModOpen(true)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#214C38] px-3 text-xs font-semibold text-white hover:bg-[#193B2B] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Guide
                    </button>
                  )}
                </div>

                <div className="mt-3 space-y-2.5">
                  {learningModules.map((m) => (
                    <div key={m.id} className="rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-[#214C38]">
                          {m.category}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#214C38]">
                          {m.passed_count || 0} passed
                        </span>
                      </div>
                      <p className="mt-1 font-bold text-[#29332D]">{m.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#4C5D53]">
                        {m.duration_mins} min • {m.points_eligible} pts eligible
                      </p>
                    </div>
                  ))}
                </div>
              </SurfaceCard>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 6: DUTY RELIABILITY & DISPUTES                                */}
        {/* ================================================================= */}
        {tab === 'reliability' && (
          <div className="space-y-4">
            <InlineNotice tone="info" title="Fair & Transparent Duty Reliability Governance">
              Unverified family ratings never auto-reject or penalize nurses. Admin reviews documented attendance, completion, handover, and verified feedback—and nurses can submit correction or dispute requests at any time.
            </InlineNotice>

            <SurfaceCard className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#29332D]">Assignment Reliability Records ({reliabilityRecords.length})</h3>
                <button
                  type="button"
                  onClick={() => void loadReliability()}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE6DE] bg-white px-3 text-xs font-semibold text-[#214C38] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </button>
              </div>

              {relLoading ? (
                <div className="flex h-36 items-center justify-center gap-2 text-xs text-[#4C5D53]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#214C38]" /> Loading reliability records...
                </div>
              ) : reliabilityRecords.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#4C5D53]">No confirmed assignments yet.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {reliabilityRecords.map((r) => (
                    <div
                      key={r.assignment_id}
                      className={`rounded-xl border p-4 text-xs ${
                        r.dispute_status === 'Disputed'
                          ? 'border-amber-300 bg-amber-50/50'
                          : 'border-[#DCE6DE] bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#214C38]">{r.assignment_ref}</span>
                            <StatusBadge status={r.assignment_status} />
                            <StatusBadge status={r.admin_review_status || 'Pending Review'} />
                            {r.dispute_status && r.dispute_status !== 'None' && <StatusBadge status={r.dispute_status} />}
                          </div>
                          <p className="mt-1 font-bold text-[#29332D]">
                            {r.nurse_name} ({r.nurse_code || `#${r.nurse_user_id}`}) — {r.duty_title || r.care_category}
                          </p>
                          <p className="text-[11px] text-[#4C5D53]">
                            {r.start_date} to {r.end_date}
                          </p>
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => openReliabilityModal(r)}
                            className="rounded-lg bg-[#214C38] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#193B2B] cursor-pointer"
                          >
                            {r.dispute_status === 'Disputed' ? 'Resolve Dispute' : 'Update Record'}
                          </button>
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-lg bg-[#F8F7F1] p-2">
                          <span className="text-[10px] text-[#5A6C62]">Acceptance</span>
                          <p className="font-semibold text-[#29332D]">{r.duty_accepted_on_time || 'Not Recorded'}</p>
                        </div>
                        <div className="rounded-lg bg-[#F8F7F1] p-2">
                          <span className="text-[10px] text-[#5A6C62]">Attendance</span>
                          <p className="font-semibold text-[#29332D]">{r.attendance_status || 'Not Recorded'}</p>
                        </div>
                        <div className="rounded-lg bg-[#F8F7F1] p-2">
                          <span className="text-[10px] text-[#5A6C62]">Completion</span>
                          <p className="font-semibold text-[#29332D]">{r.completion_status || 'In Progress'}</p>
                        </div>
                        <div className="rounded-lg bg-[#F8F7F1] p-2">
                          <span className="text-[10px] text-[#5A6C62]">Handover / Incidents</span>
                          <p className="font-semibold text-[#29332D]">
                            {r.handover_status || 'Not Recorded'} • {r.incidents_count ?? 0} incident(s)
                          </p>
                        </div>
                      </div>

                      {r.dispute_reason && (
                        <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                          <strong>Nurse Correction Request:</strong> {r.dispute_reason}
                        </div>
                      )}
                      {r.verified_family_feedback && (
                        <p className="mt-2 text-[11px] text-[#4C5D53]">
                          <strong>Family Feedback ({r.family_feedback_verified ? 'Admin-Verified' : 'Unverified'}):</strong>{' '}
                          {r.verified_family_feedback}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* MODALS                                                            */}
      {/* ================================================================= */}

      {/* CRM Notes & Follow-Ups Modal */}
      <ModalSheet
        open={Boolean(notesNurse)}
        onClose={() => setNotesNurse(null)}
        title={notesNurse ? `CRM Notes · ${notesNurse.full_name}` : ''}
        subtitle={notesNurse ? `${notesNurse.nurse_id} • ${notesNurse.mobile}` : ''}
      >
        <div className="space-y-4">
          {isAdmin && (
            <form onSubmit={(e) => void handleAddNote(e)} className="space-y-2.5 rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] p-3.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={noteForm.note_type}
                  onChange={(e) => setNoteForm({ ...noteForm, note_type: e.target.value })}
                  className="h-9 rounded-lg border border-[#DCE6DE] bg-white px-2.5 text-xs font-semibold"
                >
                  <option value="Internal Note">Internal Note</option>
                  <option value="Follow-Up Call">Follow-Up Call</option>
                  <option value="Availability Check">Availability Check</option>
                  <option value="Onboarding Support">Onboarding Support</option>
                  <option value="Retention Outreach">Retention Outreach</option>
                </select>
                <input
                  type="date"
                  value={noteForm.follow_up_date}
                  onChange={(e) => setNoteForm({ ...noteForm, follow_up_date: e.target.value })}
                  className="h-9 rounded-lg border border-[#DCE6DE] bg-white px-2.5 text-xs"
                  aria-label="Follow-up date"
                />
              </div>
              <textarea
                rows={2}
                required
                minLength={3}
                value={noteForm.note}
                onChange={(e) => setNoteForm({ ...noteForm, note: e.target.value })}
                placeholder="Add internal coordination note or follow-up outcome..."
                className="w-full rounded-lg border border-[#DCE6DE] bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={noteSaving}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-3.5 text-xs font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
              >
                {noteSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Note
              </button>
            </form>
          )}

          {notesLoading ? (
            <p className="text-center text-xs text-[#4C5D53]">Loading notes...</p>
          ) : crmNotes.length === 0 ? (
            <p className="text-center text-xs text-[#4C5D53]">No internal CRM notes recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {crmNotes.map((n) => (
                <div key={n.id} className="rounded-xl border border-[#DCE6DE] bg-white p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#214C38]">{n.note_type}</span>
                    <StatusBadge status={n.follow_up_status} />
                  </div>
                  <p className="mt-1 text-[#29332D]">{n.note}</p>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A6C62]">
                    <span>
                      {n.author_name} • {new Date(n.created_at).toLocaleDateString()}
                      {n.follow_up_date ? ` • Follow-up: ${n.follow_up_date}` : ''}
                    </span>
                    {isAdmin && n.follow_up_status === 'Open' && (
                      <button
                        type="button"
                        onClick={() => void handleMarkNoteStatus(n.id, 'Completed')}
                        className="font-semibold text-[#214C38] hover:underline cursor-pointer"
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </ModalSheet>

      {/* Edit Reward Rule Modal */}
      <ModalSheet
        open={Boolean(editingRule)}
        onClose={() => setEditingRule(null)}
        title={editingRule ? `Edit Reward Rule · ${editingRule.category}` : ''}
      >
        {editingRule && (
          <form onSubmit={(e) => void handleSaveRule(e)} className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold">Rule Title</label>
              <input
                type="text"
                required
                value={editingRule.title}
                onChange={(e) => setEditingRule({ ...editingRule, title: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Default Points</label>
              <input
                type="number"
                min={0}
                max={5000}
                required
                value={editingRule.default_points}
                onChange={(e) => setEditingRule({ ...editingRule, default_points: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Description</label>
              <textarea
                rows={2}
                required
                value={editingRule.description}
                onChange={(e) => setEditingRule({ ...editingRule, description: e.target.value })}
                className="w-full rounded-lg border border-[#DCE6DE] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Eligibility Criteria</label>
              <textarea
                rows={2}
                value={editingRule.eligibility_criteria || ''}
                onChange={(e) => setEditingRule({ ...editingRule, eligibility_criteria: e.target.value })}
                className="w-full rounded-lg border border-[#DCE6DE] px-3 py-2"
              />
            </div>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={Boolean(editingRule.is_active)}
                onChange={(e) => setEditingRule({ ...editingRule, is_active: e.target.checked })}
              />
              Rule Active
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="submit"
                disabled={ruleBusy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 font-semibold text-white cursor-pointer"
              >
                {ruleBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Rule
              </button>
            </div>
          </form>
        )}
      </ModalSheet>

      {/* New Reward Cycle Modal */}
      <ModalSheet open={newCycleOpen} onClose={() => setNewCycleOpen(false)} title="Create Bi-Monthly Reward Cycle">
        <form onSubmit={(e) => void handleCreateCycle(e)} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-semibold">Cycle Code *</label>
              <input
                type="text"
                required
                placeholder="CYCLE-2027-JANFEB"
                value={cycleForm.cycle_code}
                onChange={(e) => setCycleForm({ ...cycleForm, cycle_code: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Cycle Title *</label>
              <input
                type="text"
                required
                placeholder="Jan–Feb 2027 Recognition Cycle"
                value={cycleForm.title}
                onChange={(e) => setCycleForm({ ...cycleForm, title: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-semibold">Start Date *</label>
              <input
                type="date"
                required
                value={cycleForm.start_date}
                onChange={(e) => setCycleForm({ ...cycleForm, start_date: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">End Date *</label>
              <input
                type="date"
                required
                value={cycleForm.end_date}
                onChange={(e) => setCycleForm({ ...cycleForm, end_date: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Terms & Redemption Note</label>
            <textarea
              rows={2}
              value={cycleForm.redemption_terms}
              onChange={(e) => setCycleForm({ ...cycleForm, redemption_terms: e.target.value })}
              placeholder="Recognition points are subject to Admin review and published cycle terms."
              className="w-full rounded-lg border border-[#DCE6DE] px-3 py-2"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={cycleBusy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 font-semibold text-white cursor-pointer"
            >
              {cycleBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Cycle
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Add Manual Reward Entry Modal */}
      <ModalSheet open={newLedgerOpen} onClose={() => setNewLedgerOpen(false)} title="Add DreamCare Rewards Recognition">
        <form onSubmit={(e) => void handleCreateLedgerEntry(e)} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold">Select Nurse *</label>
            <select
              required
              value={ledgerForm.nurse_user_id}
              onChange={(e) => setLedgerForm({ ...ledgerForm, nurse_user_id: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-3"
            >
              <option value="">Choose a nurse...</option>
              {nurses.map((n) => (
                <option key={n.user_id} value={n.user_id}>
                  {n.full_name} ({n.nurse_id})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-semibold">Category</label>
              <select
                value={ledgerForm.category}
                onChange={(e) => setLedgerForm({ ...ledgerForm, category: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-3"
              >
                {REWARD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Points</label>
              <input
                type="number"
                min={0}
                max={5000}
                required
                value={ledgerForm.points}
                onChange={(e) => setLedgerForm({ ...ledgerForm, points: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Recognition Title *</label>
            <input
              type="text"
              required
              placeholder="e.g., Zero-exception shift handover & punctual completion"
              value={ledgerForm.title}
              onChange={(e) => setLedgerForm({ ...ledgerForm, title: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-semibold">Reward Cycle</label>
              <select
                value={ledgerForm.cycle_id}
                onChange={(e) => setLedgerForm({ ...ledgerForm, cycle_id: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-3"
              >
                <option value="">Auto (Active Cycle)</option>
                {rewardsData.cycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.cycle_code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Initial Status</label>
              <select
                value={ledgerForm.approval_status}
                onChange={(e) => setLedgerForm({ ...ledgerForm, approval_status: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-3"
              >
                <option value="Approved">Approved</option>
                <option value="Pending Review">Pending Review</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Admin Remarks</label>
            <textarea
              rows={2}
              value={ledgerForm.admin_remarks}
              onChange={(e) => setLedgerForm({ ...ledgerForm, admin_remarks: e.target.value })}
              className="w-full rounded-lg border border-[#DCE6DE] px-3 py-2"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={ledgerBusy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 font-semibold text-white cursor-pointer"
            >
              {ledgerBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Entry
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Review Reward Ledger Entry Modal */}
      <ModalSheet
        open={Boolean(reviewEntry)}
        onClose={() => setReviewEntry(null)}
        title="Review DreamCare Rewards Entry"
        subtitle={reviewEntry ? `${reviewEntry.nurse_name} · ${reviewEntry.title}` : ''}
      >
        {reviewEntry && (
          <form onSubmit={(e) => void handleDecideEntry(e)} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-semibold">Approval Decision</label>
                <select
                  value={entryDecision.approval_status}
                  onChange={(e) => setEntryDecision({ ...entryDecision, approval_status: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-3"
                >
                  <option value="Pending Review">Pending Review</option>
                  <option value="Approved">Approved</option>
                  <option value="Fulfilled">Fulfilled</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Points</label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={entryDecision.points}
                  onChange={(e) => setEntryDecision({ ...entryDecision, points: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-semibold">Fulfilment Status</label>
                <select
                  value={entryDecision.fulfilment_status}
                  onChange={(e) => setEntryDecision({ ...entryDecision, fulfilment_status: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-3"
                >
                  <option value="Pending">Pending</option>
                  <option value="Fulfilled">Fulfilled</option>
                  <option value="Not Applicable">Not Applicable</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Fulfilment Reference</label>
                <input
                  type="text"
                  placeholder="Voucher / certificate ref"
                  value={entryDecision.fulfilment_reference}
                  onChange={(e) => setEntryDecision({ ...entryDecision, fulfilment_reference: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Admin Remarks</label>
              <textarea
                rows={2}
                value={entryDecision.admin_remarks}
                onChange={(e) => setEntryDecision({ ...entryDecision, admin_remarks: e.target.value })}
                className="w-full rounded-lg border border-[#DCE6DE] px-3 py-2"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={entryBusy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 font-semibold text-white cursor-pointer"
              >
                {entryBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Decision
              </button>
            </div>
          </form>
        )}
      </ModalSheet>

      {/* Review Referral Modal */}
      <ModalSheet
        open={Boolean(reviewReferral)}
        onClose={() => setReviewReferral(null)}
        title="Verify Nurse Referral Eligibility"
        subtitle={reviewReferral ? `${reviewReferral.referrer_name} referred ${reviewReferral.referred_name}` : ''}
      >
        {reviewReferral && (
          <form onSubmit={(e) => void handleReviewReferral(e)} className="space-y-3 text-xs">
            <div className="rounded-xl bg-[#F8F7F1] p-3">
              Referred Profile: <strong>{reviewReferral.referred_profile_completion}% complete</strong> • Status:{' '}
              <strong>{reviewReferral.referred_approval_status}</strong>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Eligibility Decision</label>
              <select
                value={refForm.eligibility_status}
                onChange={(e) => setRefForm({ ...refForm, eligibility_status: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-3"
              >
                <option value="Pending Review">Pending Review</option>
                <option value="Eligible">Eligible</option>
                <option value="Ineligible">Ineligible</option>
                <option value="Duplicate Blocked">Duplicate Blocked</option>
              </select>
            </div>
            {refForm.eligibility_status === 'Eligible' && !reviewReferral.reward_ledger_id && (
              <div className="space-y-2 rounded-xl border border-[#DCE6DE] bg-[#E4F1E7]/50 p-3">
                <label className="flex items-center gap-2 font-semibold text-[#214C38]">
                  <input
                    type="checkbox"
                    checked={refForm.issue_reward_entry}
                    onChange={(e) => setRefForm({ ...refForm, issue_reward_entry: e.target.checked })}
                  />
                  Approve DreamCare Rewards entry for referrer
                </label>
                {refForm.issue_reward_entry && (
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    value={refForm.points}
                    onChange={(e) => setRefForm({ ...refForm, points: e.target.value })}
                    className="h-8 w-32 rounded-lg border border-[#DCE6DE] bg-white px-2.5"
                  />
                )}
              </div>
            )}
            <div>
              <label className="mb-1 block font-semibold">Admin Remarks</label>
              <textarea
                rows={2}
                value={refForm.admin_remarks}
                onChange={(e) => setRefForm({ ...refForm, admin_remarks: e.target.value })}
                className="w-full rounded-lg border border-[#DCE6DE] px-3 py-2"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={refBusy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 font-semibold text-white cursor-pointer"
              >
                {refBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Referral Review
              </button>
            </div>
          </form>
        )}
      </ModalSheet>

      {/* Publish Learning Module Modal */}
      <ModalSheet open={newModOpen} onClose={() => setNewModOpen(false)} title="Publish Nurse Learning Guide">
        <form onSubmit={(e) => void handleCreateModule(e)} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-semibold">Category</label>
              <select
                value={modForm.category}
                onChange={(e) => setModForm({ ...modForm, category: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
              >
                {LEARNING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="mb-1 block font-semibold">Mins</label>
                <input
                  type="number"
                  min={2}
                  max={60}
                  value={modForm.duration_mins}
                  onChange={(e) => setModForm({ ...modForm, duration_mins: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] px-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Points</label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={modForm.points_eligible}
                  onChange={(e) => setModForm({ ...modForm, points_eligible: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] px-2"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Guide Title *</label>
            <input
              type="text"
              required
              value={modForm.title}
              onChange={(e) => setModForm({ ...modForm, title: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#DCE6DE] px-3"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Short Summary *</label>
            <textarea
              rows={2}
              required
              value={modForm.summary}
              onChange={(e) => setModForm({ ...modForm, summary: e.target.value })}
              className="w-full rounded-lg border border-[#DCE6DE] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Guide Content *</label>
            <textarea
              rows={3}
              required
              value={modForm.section_body}
              onChange={(e) => setModForm({ ...modForm, section_body: e.target.value })}
              className="w-full rounded-lg border border-[#DCE6DE] px-3 py-2"
            />
          </div>
          <div className="space-y-2 rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] p-3">
            <p className="font-bold text-[#214C38]">Quick Check Question</p>
            <input
              type="text"
              required
              placeholder="Question text"
              value={modForm.quiz_q}
              onChange={(e) => setModForm({ ...modForm, quiz_q: e.target.value })}
              className="h-8 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
            />
            <input
              type="text"
              required
              placeholder="Option A"
              value={modForm.opt0}
              onChange={(e) => setModForm({ ...modForm, opt0: e.target.value })}
              className="h-8 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
            />
            <input
              type="text"
              required
              placeholder="Option B"
              value={modForm.opt1}
              onChange={(e) => setModForm({ ...modForm, opt1: e.target.value })}
              className="h-8 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
            />
            <input
              type="text"
              placeholder="Option C (optional)"
              value={modForm.opt2}
              onChange={(e) => setModForm({ ...modForm, opt2: e.target.value })}
              className="h-8 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
            />
            <select
              value={modForm.correctIndex}
              onChange={(e) => setModForm({ ...modForm, correctIndex: e.target.value })}
              className="h-8 rounded-lg border border-[#DCE6DE] bg-white px-2.5"
            >
              <option value="0">Correct: Option A</option>
              <option value="1">Correct: Option B</option>
              <option value="2">Correct: Option C</option>
            </select>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={modBusy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 font-semibold text-white cursor-pointer"
            >
              {modBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Publish Guide
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Update Reliability Record & Resolve Dispute Modal */}
      <ModalSheet
        open={Boolean(editRel)}
        onClose={() => setEditRel(null)}
        title={editRel ? `Duty Reliability · ${editRel.assignment_ref}` : ''}
        subtitle={editRel ? `${editRel.nurse_name} — ${editRel.duty_title || editRel.care_category}` : ''}
      >
        {editRel && (
          <form onSubmit={(e) => void handleSaveReliability(e)} className="space-y-3 text-xs">
            {editRel.dispute_reason && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <strong>Nurse Dispute / Correction Request:</strong> {editRel.dispute_reason}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-semibold">Duty Acceptance</label>
                <select
                  value={relForm.duty_accepted_on_time}
                  onChange={(e) => setRelForm({ ...relForm, duty_accepted_on_time: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
                >
                  <option value="Yes">Yes (On Time)</option>
                  <option value="Late">Late</option>
                  <option value="Not Recorded">Not Recorded</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Attendance</label>
                <select
                  value={relForm.attendance_status}
                  onChange={(e) => setRelForm({ ...relForm, attendance_status: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
                >
                  <option value="Punctual">Punctual</option>
                  <option value="Minor Delay">Minor Delay</option>
                  <option value="Unplanned Absence">Unplanned Absence</option>
                  <option value="Not Recorded">Not Recorded</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Completion</label>
                <select
                  value={relForm.completion_status}
                  onChange={(e) => setRelForm({ ...relForm, completion_status: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
                >
                  <option value="In Progress">In Progress</option>
                  <option value="Completed Smoothly">Completed Smoothly</option>
                  <option value="Completed with Notes">Completed with Notes</option>
                  <option value="Early Exit">Early Exit</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Shift Handover</label>
                <select
                  value={relForm.handover_status}
                  onChange={(e) => setRelForm({ ...relForm, handover_status: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
                >
                  <option value="Not Recorded">Not Recorded</option>
                  <option value="Proper Handover">Proper Handover</option>
                  <option value="Delayed Handover">Delayed Handover</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-semibold">Documented Incidents</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={relForm.incidents_count}
                  onChange={(e) => setRelForm({ ...relForm, incidents_count: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] px-2.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Admin Review Status</label>
                <select
                  value={relForm.admin_review_status}
                  onChange={(e) => setRelForm({ ...relForm, admin_review_status: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
                >
                  <option value="Pending Review">Pending Review</option>
                  <option value="Verified">Verified</option>
                  <option value="Under Dispute Review">Under Dispute Review</option>
                  <option value="Corrected">Corrected</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Verified Family Feedback</label>
              <textarea
                rows={2}
                value={relForm.verified_family_feedback}
                onChange={(e) => setRelForm({ ...relForm, verified_family_feedback: e.target.value })}
                className="w-full rounded-lg border border-[#DCE6DE] px-3 py-2"
              />
              <label className="mt-1 flex items-center gap-2 text-[11px] text-[#4C5D53]">
                <input
                  type="checkbox"
                  checked={relForm.family_feedback_verified}
                  onChange={(e) => setRelForm({ ...relForm, family_feedback_verified: e.target.checked })}
                />
                Verified by Maruti Dreamkits Admin (unverified comments never penalize nurses)
              </label>
            </div>
            {editRel.dispute_status && editRel.dispute_status !== 'None' && (
              <div className="grid grid-cols-1 gap-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                <div>
                  <label className="mb-1 block font-semibold">Dispute Resolution Status</label>
                  <select
                    value={relForm.dispute_status}
                    onChange={(e) => setRelForm({ ...relForm, dispute_status: e.target.value })}
                    className="h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5"
                  >
                    <option value="Disputed">Disputed</option>
                    <option value="Resolved - Updated">Resolved - Updated</option>
                    <option value="Resolved - Upheld">Resolved - Upheld</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Resolution Notes</label>
                  <textarea
                    rows={2}
                    value={relForm.dispute_resolution_notes}
                    onChange={(e) => setRelForm({ ...relForm, dispute_resolution_notes: e.target.value })}
                    className="w-full rounded-lg border border-[#DCE6DE] bg-white px-3 py-2"
                  />
                </div>
              </div>
            )}
            <div>
              <label className="mb-1 block font-semibold">Admin Review Remarks</label>
              <textarea
                rows={2}
                value={relForm.admin_remarks}
                onChange={(e) => setRelForm({ ...relForm, admin_remarks: e.target.value })}
                className="w-full rounded-lg border border-[#DCE6DE] px-3 py-2"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={relBusy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 font-semibold text-white cursor-pointer"
              >
                {relBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Reliability Record
              </button>
            </div>
          </form>
        )}
      </ModalSheet>
    </WorkspaceShell>
  );
}
