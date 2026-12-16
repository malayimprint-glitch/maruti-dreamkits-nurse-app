import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useRoute } from 'wouter';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileJson,
  FileText,
  HeartPulse,
  HelpCircle,
  History,
  Loader2,
  Lock,
  MapPin,
  PhoneCall,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, ModalSheet, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { VoiceInputWrapper } from '@/components/VoiceInputWrapper';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';

const ASSIGNMENT_FILTER_TABS = [
  'All',
  'Active',
  'Upcoming',
  'Confirmed',
  'On Hold',
  'Completed',
  'Cancelled',
  'Disputed',
] as const;

const DEFAULT_CARE_TASKS = [
  { key: 'physiotherapy', label: 'Physiotherapy', defaultTime: '09:00' },
  { key: 'swallow_therapy', label: 'Swallow Therapy', defaultTime: '10:00' },
  { key: 'nebulisation', label: 'Nebulisation', defaultTime: '08:00' },
  { key: 'medication_assistance', label: 'Medication Assistance (Authorised)', defaultTime: '08:30' },
  { key: 'sponge_bath', label: 'Sponge Bath & Hygiene', defaultTime: '07:30' },
  { key: 'motion', label: 'Bowel / Motion Care', defaultTime: '08:00' },
  { key: 'laundry', label: 'Patient Linen & Laundry', defaultTime: '11:00' },
  { key: 'seating', label: 'Seating & Positioning', defaultTime: '10:30' },
  { key: 'mobility_assistance', label: 'Mobility Assistance', defaultTime: '16:00' },
  { key: 'other_care', label: 'Other Admin-Configured Care Activity', defaultTime: '14:00' },
];

const DEFAULT_VITAL_TYPES = [
  { key: 'blood_pressure', label: 'Blood Pressure', unit: 'mmHg', placeholder: 'e.g., 120/80' },
  { key: 'pulse', label: 'Pulse Rate', unit: 'bpm', placeholder: 'e.g., 76' },
  { key: 'temperature', label: 'Temperature', unit: '°F', placeholder: 'e.g., 98.4' },
  { key: 'oxygen_saturation', label: 'Oxygen Saturation (SpO2)', unit: '%', placeholder: 'e.g., 98' },
  { key: 'blood_glucose', label: 'Blood Glucose', unit: 'mg/dL', placeholder: 'e.g., 118' },
  { key: 'respiratory_rate', label: 'Respiratory Rate', unit: 'breaths/min', placeholder: 'e.g., 16' },
  { key: 'other_vital', label: 'Other Measurement', unit: '', placeholder: 'Enter reading & unit' },
];

const CARE_NOTE_TYPES = [
  'Daily Observation',
  'Care Update',
  'Shift Handover',
  'Incident',
  'Admin Attention',
] as const;

export function NurseAssignmentsPage() {
  const { tr } = useLanguage();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [counts, setCounts] = useState<any>({
    total: 0,
    confirmed: 0,
    upcoming: 0,
    active: 0,
    onHold: 0,
    completed: 0,
    cancelled: 0,
    disputed: 0,
  });
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reliabilityMap, setReliabilityMap] = useState<Record<string, any>>({});
  const [disputeRecord, setDisputeRecord] = useState<any>(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeBusy, setDisputeBusy] = useState(false);
  const [disputeNotice, setDisputeNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [res, relRes] = await Promise.all([
        apiRequest('/api/assignments'),
        apiRequest('/api/nurse/reliability').catch(() => ({ records: [] })),
      ]);
      setAssignments(res.assignments || []);
      if (res.counts) setCounts(res.counts);
      const map: Record<string, any> = {};
      for (const rec of relRes.records || []) {
        map[String(rec.assignment_id)] = rec;
      }
      setReliabilityMap(map);
    } catch (err: any) {
      setError(err?.message || 'Unable to load your confirmed assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  const handleSubmitDispute = async (e: FormEvent) => {
    e.preventDefault();
    if (!disputeRecord) return;
    setDisputeBusy(true);
    setDisputeNotice(null);
    try {
      const res = await apiRequest(`/api/nurse/reliability/${disputeRecord.id}/dispute`, {
        method: 'POST',
        body: { dispute_reason: disputeReason },
      });
      setDisputeRecord(null);
      setDisputeReason('');
      setDisputeNotice({ tone: 'success', text: res.message || 'Correction request submitted to Admin.' });
      await loadAssignments();
    } catch (err: any) {
      setDisputeNotice({ tone: 'error', text: err?.message || 'Unable to submit correction request.' });
    } finally {
      setDisputeBusy(false);
    }
  };

  const filtered =
    statusFilter === 'All'
      ? assignments
      : assignments.filter((a) => a.status === statusFilter);

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title={tr('My Duties & Confirmed Assignments', 'मेरी कन्फर्म ड्यूटी और असाइनमेंट')}
          subtitle={tr(
            'Only Maruti Dreamkits Admin-confirmed assignments appear here. Open your Active Care Workspace to log daily care tasks, vital signs, and shift handover notes.',
            'यहाँ केवल एडमिन द्वारा कन्फर्म असाइनमेंट दिखाई देते हैं। सक्रिय ड्यूटी के लिए केयर वर्कस्पेस खोलें।'
          )}
          action={
            <Link
              href="/nurse/duties?tab=opportunities"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
            >
              {tr('Browse Opportunities', 'नए अवसर देखें')} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />

        {error && <InlineNotice tone="error">{error}</InlineNotice>}
        {disputeNotice && <InlineNotice tone={disputeNotice.tone}>{disputeNotice.text}</InlineNotice>}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <SurfaceCard className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Active Duties</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-700 tabular-nums">{counts.active}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Care Workspace open</p>
          </SurfaceCard>
          <SurfaceCard className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Confirmed / Upcoming</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-[#145DA0] tabular-nums">
              {(counts.confirmed || 0) + (counts.upcoming || 0)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Scheduled shifts</p>
          </SurfaceCard>
          <SurfaceCard className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Completed Duties</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-[#172B4D] tabular-nums">{counts.completed}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Duty history retained</p>
          </SurfaceCard>
          <SurfaceCard className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">On Hold / Other</p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-amber-700 tabular-nums">
              {(counts.onHold || 0) + (counts.cancelled || 0) + (counts.disputed || 0)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Closed or paused</p>
          </SurfaceCard>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap gap-1.5">
          {ASSIGNMENT_FILTER_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`h-8 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                statusFilter === tab
                  ? 'border-[#214C38] bg-[#214C38] text-white'
                  : 'border-[#DCE8DF] bg-white text-[#4A5A52] hover:bg-[#F8F7F1]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" /> Loading confirmed assignments...
          </div>
        ) : filtered.length === 0 ? (
          <SurfaceCard className="p-10 text-center">
            <Calendar className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-3 text-base font-bold text-[#172B4D]">
              {statusFilter === 'All'
                ? tr('No confirmed assignments yet', 'अभी कोई कन्फर्म असाइनमेंट नहीं है')
                : `No assignments in "${statusFilter}"`}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#4A5D75]">
              {statusFilter === 'All'
                ? 'Only duties formally confirmed by Maruti Dreamkits Admin after nurse acceptance and family agreement appear here.'
                : 'Try switching the status filter above to view your active, upcoming, or historical duties.'}
            </p>
            {statusFilter === 'All' && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link
                  href="/nurse/duties?tab=opportunities"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 text-xs font-semibold text-white hover:bg-[#193B2B]"
                >
                  Browse Care Opportunities
                </Link>
                <Link
                  href="/nurse/duties?tab=applications"
                  className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  View My Applications
                </Link>
              </div>
            )}
          </SurfaceCard>
        ) : (
          <div className="space-y-4">
            {filtered.map((asg) => {
              const isActive = asg.status === 'Active';
              const isEnded = ['Completed', 'Cancelled', 'On Hold', 'Disputed'].includes(asg.status);
              return (
                <SurfaceCard
                  key={asg.id}
                  className={`p-5 ${isActive ? 'border-emerald-300 ring-1 ring-emerald-100' : ''}`}
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#145DA0]">{asg.assignment_ref}</span>
                        <span className="font-mono text-[11px] font-semibold text-[#1BA39C]">{asg.duty_code}</span>
                        <StatusBadge status={asg.status} />
                        {asg.risk_classification && <StatusBadge status={asg.risk_classification} />}
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {asg.care_mode}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#172B4D]">
                        {asg.duty_title || asg.care_category}
                      </h3>
                      <p className="text-xs font-medium text-[#145DA0]">{asg.care_category}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A5D75]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#145DA0]" />
                          {asg.general_location}, {asg.city}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {asg.shift_timing} • {asg.duty_frequency}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {asg.start_date} to {asg.end_date}
                        </span>
                      </div>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="font-mono text-base font-bold text-[#172B4D] tabular-nums">
                        {asg.compensation_display}
                      </p>
                      {isActive && asg.pending_tasks_count > 0 && (
                        <p className="mt-1 text-xs font-semibold text-amber-700">
                          {asg.pending_tasks_count} pending daily task(s)
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-[#4A5D75]">
                    <span className="font-bold text-[#172B4D]">Authorised Care Summary: </span>
                    {asg.authorised_care_summary}
                  </div>

                  {/* Phase 7: Transparent Duty Reliability Record & Correction/Dispute Process */}
                  {reliabilityMap[asg.id] && (() => {
                    const rel = reliabilityMap[asg.id];
                    return (
                      <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#214C38]" />
                            <span className="font-bold text-[#29332D]">Duty Reliability Record</span>
                            <StatusBadge status={rel.admin_review_status || 'Pending Review'} />
                            {rel.dispute_status && rel.dispute_status !== 'None' && (
                              <StatusBadge status={rel.dispute_status} />
                            )}
                          </div>
                          {rel.dispute_status !== 'Disputed' && (
                            <button
                              type="button"
                              onClick={() => {
                                setDisputeRecord(rel);
                                setDisputeReason('');
                              }}
                              className="text-[11px] font-semibold text-[#214C38] hover:underline cursor-pointer"
                            >
                              Request Correction / Review
                            </button>
                          )}
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 text-[11px]">
                          <div>
                            <span className="text-[#5A6C62]">Acceptance: </span>
                            <strong className="text-[#29332D]">{rel.duty_accepted_on_time}</strong>
                          </div>
                          <div>
                            <span className="text-[#5A6C62]">Attendance: </span>
                            <strong className="text-[#29332D]">{rel.attendance_status}</strong>
                          </div>
                          <div>
                            <span className="text-[#5A6C62]">Completion: </span>
                            <strong className="text-[#29332D]">{rel.completion_status}</strong>
                          </div>
                          <div>
                            <span className="text-[#5A6C62]">Handover: </span>
                            <strong className="text-[#29332D]">{rel.handover_status}</strong>
                          </div>
                        </div>
                        {rel.verified_family_feedback && Boolean(rel.family_feedback_verified) && (
                          <p className="mt-1.5 text-[11px] text-[#4C5D53]">
                            <strong>Admin-Verified Family Feedback:</strong> {rel.verified_family_feedback}
                          </p>
                        )}
                        {rel.dispute_resolution_notes && (
                          <p className="mt-1 text-[11px] text-[#214C38]">
                            <strong>Admin Dispute Resolution:</strong> {rel.dispute_resolution_notes}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  <div className="mt-4 flex flex-col justify-between gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <PhoneCall className="h-3.5 w-3.5 text-[#1BA39C]" />
                        {asg.admin_support_contact}
                      </span>
                      <Link href="/nurse/help" className="font-semibold text-[#145DA0] hover:underline">
                        Contact Admin Desk
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isActive ? (
                        <Link
                          href={`/nurse/assignments/${asg.id}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-xs font-semibold text-white hover:bg-[#0F487D]"
                        >
                          <Stethoscope className="h-4 w-4" />
                          Open Care Workspace
                        </Link>
                      ) : !isEnded ? (
                        <Link
                          href={`/nurse/assignments/${asg.id}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#145DA0] bg-white px-4 text-xs font-semibold text-[#145DA0] hover:bg-[#E8F4FB]"
                        >
                          View Shift Overview
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                          <Lock className="h-3.5 w-3.5" />
                          Workspace Closed — History Retained
                        </span>
                      )}
                    </div>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Nurse Correction / Dispute Modal for Reliability Records */}
      <ModalSheet
        open={Boolean(disputeRecord)}
        onClose={() => setDisputeRecord(null)}
        title="Request Duty Reliability Correction / Review"
        subtitle={
          disputeRecord
            ? `${disputeRecord.assignment_ref} — Unverified ratings never auto-penalize nurses. Admin reviews every dispute fairly.`
            : ''
        }
      >
        <form onSubmit={(e) => void handleSubmitDispute(e)} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-[#29332D]">
              Explain what needs review or correction *
            </label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Share clear shift timing, handover, or factual details so Maruti Dreamkits Admin can review and update your reliability record..."
              className="w-full rounded-xl border border-[#DCE6DE] bg-white px-3 py-2 text-xs focus:border-[#214C38] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDisputeRecord(null)}
              className="h-9 rounded-xl border border-[#DCE6DE] bg-white px-4 font-semibold text-[#4C5D53] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={disputeBusy}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
            >
              {disputeBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Submit Review Request
            </button>
          </div>
        </form>
      </ModalSheet>
    </WorkspaceShell>
  );
}

const TWO_HOURLY_SHIFT_TEMPLATE = [
  { id: '2h-0800', scheduled_time: '08:00', task_label: 'Shift Handover, Baseline Vitals & Comfort Check', task_label_hi: 'शिफ्ट हैंडओवर, वाइटल्स और आराम जाँच' },
  { id: '2h-1000', scheduled_time: '10:00', task_label: 'Medication Support, Hydration & Mobility Check', task_label_hi: 'दवा सहायता, पानी और मूवमेंट जाँच' },
  { id: '2h-1200', scheduled_time: '12:00', task_label: 'Midday Vitals, Position Turn & Meal Assistance', task_label_hi: 'दोपहर के वाइटल्स, करवट बदलना और भोजन सहायता' },
  { id: '2h-1400', scheduled_time: '14:00', task_label: 'Hygiene, Skin Integrity & Dressing Inspection', task_label_hi: 'स्वच्छता, त्वचा और ड्रेसिंग जाँच' },
  { id: '2h-1600', scheduled_time: '16:00', task_label: 'Afternoon Vitals, Intake/Output & Comfort Rounds', task_label_hi: 'शाम के वाइटल्स, इनटेक/आउटपुट और देखभाल राउंड' },
  { id: '2h-1800', scheduled_time: '18:00', task_label: 'Evening Medication & Shift Handover Summary', task_label_hi: 'शाम की दवा और शिफ्ट हैंडओवर सारांश' },
] as const;

export function AssignmentCareWorkspacePage() {
  const { user, meta } = useAuth();
  const { tr } = useLanguage();
  const [matchNurse, paramsNurse] = useRoute('/nurse/assignments/:assignmentId');
  const [matchAdmin, paramsAdmin] = useRoute('/admin/assignments/:assignmentId');
  const assignmentId = (matchNurse ? paramsNurse?.assignmentId : matchAdmin ? paramsAdmin?.assignmentId : '') || '';

  const isAdmin = user?.role === 'admin';
  const isClinicalReviewer = user?.role === 'clinical_reviewer';
  const isStaff = isAdmin || isClinicalReviewer;
  const backHref = isStaff ? '/admin/duties' : '/nurse/assignments';

  const [tab, setTab] = useState<'overview' | 'tasks' | 'vitals' | 'notes'>('tasks');
  const [workspace, setWorkspace] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning' | 'error' | 'info'; text: string } | null>(null);

  // Task completion edit state
  const [editingTaskId, setEditingTaskId] = useState<string | number | null>(null);
  const [taskDraft, setTaskDraft] = useState({
    completion_status: 'Completed',
    actual_completion_time: '',
    nurse_remarks: '',
    exception_reason: '',
  });
  const [taskBusy, setTaskBusy] = useState(false);
  const [quickToggleId, setQuickToggleId] = useState<string | number | null>(null);

  // Admin add daily care task form
  const [newTask, setNewTask] = useState({
    task_date: new Date().toISOString().slice(0, 10),
    task_key: 'physiotherapy',
    task_label: 'Physiotherapy',
    scheduled_time: '09:00',
  });
  const [addTaskBusy, setAddTaskBusy] = useState(false);

  // Quick Shift Vitals Panel (BP Sys/Dia, Pulse, SpO2, Temp)
  const [quickVitals, setQuickVitals] = useState({
    bpSys: '',
    bpDia: '',
    pulse: '',
    spo2: '',
    temp: '',
    remarks: '',
  });
  const [quickVitalBusy, setQuickVitalBusy] = useState(false);

  // Additional Vital recording form
  const [vitalForm, setVitalForm] = useState({
    recorded_date: new Date().toISOString().slice(0, 10),
    recorded_time: new Date().toTimeString().slice(0, 5),
    vital_type: 'blood_sugar',
    vital_label: 'Blood Sugar',
    recorded_value: '',
    unit: 'mg/dL',
    remarks: '',
  });
  const [vitalBusy, setVitalBusy] = useState(false);

  // Care note form
  const [noteForm, setNoteForm] = useState({
    note_type: 'Daily Observation',
    title: '',
    content: '',
    requires_admin_attention: false,
  });
  const [noteBusy, setNoteBusy] = useState(false);

  // Amendment modal state
  const [amendNote, setAmendNote] = useState<any>(null);
  const [amendReason, setAmendReason] = useState('');
  const [amendContent, setAmendContent] = useState('');
  const [amendBusy, setAmendBusy] = useState(false);

  // Admin status & care plan forms
  const [nextStatus, setNextStatus] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [statusBusy, setStatusBusy] = useState(false);

  const [planForm, setPlanForm] = useState({
    authorised_care_summary: '',
    shift_instructions: '',
    emergency_escalation_instructions: '',
    admin_support_contact: '',
  });
  const [planBusy, setPlanBusy] = useState(false);

  // Family-ready export modal
  const [familyPkg, setFamilyPkg] = useState<any>(null);
  const [exportBusy, setExportBusy] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!assignmentId) return;
    setLoading(true);
    setError('');
    setAccessCode('');
    try {
      const res = await apiRequest(`/api/assignments/${assignmentId}`);
      setWorkspace(res);
      setNextStatus(res.assignment.status);
      setPlanForm({
        authorised_care_summary: res.assignment.authorised_care_summary || '',
        shift_instructions: res.assignment.care_plan?.shiftInstructions || '',
        emergency_escalation_instructions: res.assignment.emergency_escalation_instructions || '',
        admin_support_contact: res.assignment.admin_support_contact || '',
      });
    } catch (err: any) {
      setError(err?.message || 'Unable to open Care Workspace.');
      setAccessCode(err?.code || '');
    } finally {
      setLoading(false);
    }
  }, [assignmentId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const taskCatalog = meta?.careTaskCatalog || DEFAULT_CARE_TASKS;
  const vitalCatalog = meta?.vitalTypes || DEFAULT_VITAL_TYPES;

  const handleSaveTask = async (taskId: string | number, metaInfo?: { task_label?: string; scheduled_time?: string; task_date?: string }) => {
    setTaskBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/assignments/${assignmentId}/tasks/${taskId}`, {
        method: 'PATCH',
        body: {
          ...taskDraft,
          task_label: metaInfo?.task_label,
          scheduled_time: metaInfo?.scheduled_time,
          task_date: metaInfo?.task_date || new Date().toISOString().slice(0, 10),
        },
      });
      setEditingTaskId(null);
      setNotice({
        tone: 'success',
        text: tr('Daily care task updated and logged.', 'दैनिक देखभाल कार्य अपडेट और दर्ज किया गया।'),
      });
      await loadWorkspace();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not update task.' });
    } finally {
      setTaskBusy(false);
    }
  };

  const handleQuickToggleTask = async (task: any) => {
    if (!canWrite) return;
    const isCompleted = task.completion_status === 'Completed' || task.status === 'Completed';
    const nextStatusVal = isCompleted ? 'Pending' : 'Completed';
    const nowTime = new Date().toTimeString().slice(0, 5);
    setQuickToggleId(task.id);
    setNotice(null);
    try {
      await apiRequest(`/api/assignments/${assignmentId}/tasks/${task.id}`, {
        method: 'PATCH',
        body: {
          completion_status: nextStatusVal,
          actual_completion_time: nextStatusVal === 'Completed' ? nowTime : '',
          nurse_remarks: task.nurse_remarks || '',
          exception_reason: task.exception_reason || '',
          task_label: task.task_label,
          scheduled_time: task.scheduled_time,
          task_date: task.task_date || new Date().toISOString().slice(0, 10),
        },
      });
      await loadWorkspace();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not update task.' });
    } finally {
      setQuickToggleId(null);
    }
  };

  const handleAddAdminTask = async (e: FormEvent) => {
    e.preventDefault();
    setAddTaskBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/assignments/${assignmentId}/tasks`, {
        method: 'POST',
        body: newTask,
      });
      setNotice({ tone: 'success', text: `Added task "${newTask.task_label}" to care schedule.` });
      await loadWorkspace();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not add task.' });
    } finally {
      setAddTaskBusy(false);
    }
  };

  // Automatic real-time clinical out-of-range detection for Quick Shift Vitals
  const liveVitalWarnings: { field: string; message: string; urgent?: boolean }[] = [];
  const bpSysNum = quickVitals.bpSys.trim() ? Number(quickVitals.bpSys) : null;
  const bpDiaNum = quickVitals.bpDia.trim() ? Number(quickVitals.bpDia) : null;
  const pulseNum = quickVitals.pulse.trim() ? Number(quickVitals.pulse) : null;
  const spo2Num = quickVitals.spo2.trim() ? Number(quickVitals.spo2) : null;
  const tempNum = quickVitals.temp.trim() ? Number(quickVitals.temp) : null;

  if ((bpSysNum !== null && !Number.isNaN(bpSysNum)) || (bpDiaNum !== null && !Number.isNaN(bpDiaNum))) {
    if ((bpSysNum !== null && (bpSysNum >= 140 || bpSysNum < 90)) || (bpDiaNum !== null && (bpDiaNum >= 90 || bpDiaNum < 60))) {
      liveVitalWarnings.push({
        field: 'BP',
        urgent: (bpSysNum !== null && (bpSysNum >= 160 || bpSysNum < 80)) || (bpDiaNum !== null && bpDiaNum >= 100),
        message: tr(
          `BP ${quickVitals.bpSys || '?'}/${quickVitals.bpDia || '?'} mmHg is outside normal range (90–139 / 60–89). Re-check after 5 mins & alert Admin if persistent.`,
          `बीपी ${quickVitals.bpSys || '?'}/${quickVitals.bpDia || '?'} mmHg सामान्य सीमा (90–139 / 60–89) से बाहर है। 5 मिनट बाद दोबारा जांचें और एडमिन को सूचित करें।`
        ),
      });
    }
  }
  if (pulseNum !== null && !Number.isNaN(pulseNum) && (pulseNum < 60 || pulseNum > 100)) {
    liveVitalWarnings.push({
      field: 'Pulse',
      urgent: pulseNum < 50 || pulseNum > 120,
      message: tr(
        `Pulse ${pulseNum} bpm is outside normal adult range (60–100 bpm).`,
        `पल्स ${pulseNum} bpm सामान्य सीमा (60–100 bpm) से बाहर है।`
      ),
    });
  }
  if (spo2Num !== null && !Number.isNaN(spo2Num) && spo2Num < 95) {
    liveVitalWarnings.push({
      field: 'SpO2',
      urgent: spo2Num < 92,
      message: tr(
        `SpO2 ${spo2Num}% is below 95%${spo2Num < 92 ? ' (URGENT: <92% — follow emergency escalation immediately)' : ' — verify probe placement & monitor closely'}.`,
        `ऑक्सीजन स्तर (SpO2) ${spo2Num}% सामान्य (95%+) से कम है${spo2Num < 92 ? ' (तत्काल आपातकालीन प्रोटोकॉल अपनाएं)' : ' — सेंसर जांचें और निगरानी रखें'}।`
      ),
    });
  }
  if (tempNum !== null && !Number.isNaN(tempNum) && (tempNum >= 100.4 || tempNum < 96.5)) {
    liveVitalWarnings.push({
      field: 'Temp',
      urgent: tempNum >= 102.5,
      message: tr(
        `Temperature ${tempNum}°F is outside normal range (96.5–100.3°F).`,
        `तापमान ${tempNum}°F सामान्य सीमा (96.5–100.3°F) से बाहर है।`
      ),
    });
  }

  const handleSaveQuickVitals = async (e: FormEvent) => {
    e.preventDefault();
    const today = new Date().toISOString().slice(0, 10);
    const nowTime = new Date().toTimeString().slice(0, 5);
    const entries: any[] = [];

    if (quickVitals.bpSys.trim() && quickVitals.bpDia.trim()) {
      const warn = liveVitalWarnings.find((w) => w.field === 'BP');
      entries.push({
        vital_type: 'blood_pressure',
        vital_label: 'Blood Pressure',
        recorded_value: `${quickVitals.bpSys.trim()}/${quickVitals.bpDia.trim()}`,
        unit: 'mmHg',
        recorded_date: today,
        recorded_time: nowTime,
        remarks: quickVitals.remarks.trim(),
        is_unusual: Boolean(warn),
        flag_reason: warn?.message || '',
      });
    }
    if (quickVitals.pulse.trim()) {
      const warn = liveVitalWarnings.find((w) => w.field === 'Pulse');
      entries.push({
        vital_type: 'pulse',
        vital_label: 'Pulse Rate',
        recorded_value: quickVitals.pulse.trim(),
        unit: 'bpm',
        recorded_date: today,
        recorded_time: nowTime,
        remarks: quickVitals.remarks.trim(),
        is_unusual: Boolean(warn),
        flag_reason: warn?.message || '',
      });
    }
    if (quickVitals.spo2.trim()) {
      const warn = liveVitalWarnings.find((w) => w.field === 'SpO2');
      entries.push({
        vital_type: 'spo2',
        vital_label: 'SpO2 (Oxygen)',
        recorded_value: quickVitals.spo2.trim(),
        unit: '%',
        recorded_date: today,
        recorded_time: nowTime,
        remarks: quickVitals.remarks.trim(),
        is_unusual: Boolean(warn),
        flag_reason: warn?.message || '',
      });
    }
    if (quickVitals.temp.trim()) {
      const warn = liveVitalWarnings.find((w) => w.field === 'Temp');
      entries.push({
        vital_type: 'temperature',
        vital_label: 'Temperature',
        recorded_value: quickVitals.temp.trim(),
        unit: '°F',
        recorded_date: today,
        recorded_time: nowTime,
        remarks: quickVitals.remarks.trim(),
        is_unusual: Boolean(warn),
        flag_reason: warn?.message || '',
      });
    }

    if (entries.length === 0) {
      setNotice({
        tone: 'warning',
        text: tr(
          'Enter at least one vital reading (BP, Pulse, SpO2, or Temp) before saving.',
          'सहेजने से पहले कम से कम एक वाइटल रीडिंग (बीपी, पल्स, SpO2, या तापमान) दर्ज करें।'
        ),
      });
      return;
    }

    setQuickVitalBusy(true);
    setNotice(null);
    try {
      for (const entry of entries) {
        await apiRequest(`/api/assignments/${assignmentId}/vitals`, {
          method: 'POST',
          body: entry,
        });
      }
      setQuickVitals({ bpSys: '', bpDia: '', pulse: '', spo2: '', temp: '', remarks: '' });
      setNotice({
        tone: liveVitalWarnings.length > 0 ? 'warning' : 'success',
        text:
          liveVitalWarnings.length > 0
            ? tr(
                `Saved ${entries.length} vital reading(s). Out-of-range value(s) flagged for Admin & Clinical Review.`,
                `${entries.length} वाइटल रीडिंग सहेजी गईं। असामान्य मान एडमिन और क्लिनिकल समीक्षा के लिए चिह्नित किए गए।`
              )
            : tr(
                `Saved ${entries.length} shift vital reading(s) cleanly.`,
                `${entries.length} शिफ्ट वाइटल रीडिंग सफलतापूर्वक सहेजी गईं।`
              ),
      });
      await loadWorkspace();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to save shift vitals.' });
    } finally {
      setQuickVitalBusy(false);
    }
  };

  const handleRecordVital = async (e: FormEvent) => {
    e.preventDefault();
    setVitalBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest(`/api/assignments/${assignmentId}/vitals`, {
        method: 'POST',
        body: vitalForm,
      });
      setVitalForm((prev) => ({ ...prev, recorded_value: '', remarks: '' }));
      setNotice({
        tone: res.flaggedForReview ? 'warning' : 'success',
        text: res.reviewNotice || 'Vital sign recorded.',
      });
      await loadWorkspace();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to record vital sign.' });
    } finally {
      setVitalBusy(false);
    }
  };

  const handleCreateNote = async (e: FormEvent) => {
    e.preventDefault();
    setNoteBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/assignments/${assignmentId}/notes`, {
        method: 'POST',
        body: noteForm,
      });
      setNoteForm({
        note_type: 'Daily Observation',
        title: '',
        content: '',
        requires_admin_attention: false,
      });
      setNotice({ tone: 'success', text: 'Immutable clinical care note saved.' });
      await loadWorkspace();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not save care note.' });
    } finally {
      setNoteBusy(false);
    }
  };

  const handleSubmitAmendment = async (e: FormEvent) => {
    e.preventDefault();
    if (!amendNote) return;
    setAmendBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/assignments/${assignmentId}/notes/${amendNote.id}/amend`, {
        method: 'POST',
        body: { amendment_reason: amendReason, amended_content: amendContent },
      });
      setAmendNote(null);
      setAmendReason('');
      setAmendContent('');
      setNotice({
        tone: 'success',
        text: 'Amendment appended cleanly. Original care note record remains preserved.',
      });
      await loadWorkspace();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not append amendment.' });
    } finally {
      setAmendBusy(false);
    }
  };

  const handleAdminStatusUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setStatusBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/assignments/${assignmentId}/status`, {
        method: 'PATCH',
        body: { status: nextStatus, reason: statusReason },
      });
      setStatusReason('');
      setNotice({ tone: 'success', text: `Assignment status updated to "${nextStatus}".` });
      await loadWorkspace();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not update assignment status.' });
    } finally {
      setStatusBusy(false);
    }
  };

  const handleAdminSaveCarePlan = async (e: FormEvent) => {
    e.preventDefault();
    setPlanBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/api/assignments/${assignmentId}/care-plan`, {
        method: 'PUT',
        body: planForm,
      });
      setNotice({ tone: 'success', text: 'Authorised patient-care plan and escalation instructions saved.' });
      await loadWorkspace();
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not update care plan.' });
    } finally {
      setPlanBusy(false);
    }
  };

  const handleLoadFamilyExport = async () => {
    setExportBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest(`/api/assignments/${assignmentId}/family-export`);
      setFamilyPkg(res.familyPackage);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to generate family-ready export.' });
    } finally {
      setExportBusy(false);
    }
  };

  if (loading) {
    return (
      <WorkspaceShell>
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" />
          Loading Assignment Care Workspace...
        </div>
      </WorkspaceShell>
    );
  }

  if (error || !workspace) {
    return (
      <WorkspaceShell>
        <div className="space-y-4">
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#145DA0] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {isStaff ? 'Admin Assignments' : 'My Assignments'}
          </Link>
          <InlineNotice
            tone={accessCode === 'WORKSPACE_ACCESS_ENDED' ? 'warning' : 'error'}
            title={
              accessCode === 'WORKSPACE_ACCESS_ENDED'
                ? 'Care Workspace Access Closed'
                : 'Care Workspace Restricted'
            }
          >
            {error || 'You do not have access to this assignment Care Workspace.'}
          </InlineNotice>
        </div>
      </WorkspaceShell>
    );
  }

  const { assignment, accessState, statusHistory = [], tasks = [], vitals = [], notes = [] } = workspace;
  const canWrite = Boolean(accessState?.canRecordEntries);
  const clinicalUnlocked = Boolean(accessState?.sensitivePatientDataUnlocked);

  // Merge Admin-configured tasks with default 2-hourly shift checklist if empty
  const todayIso = new Date().toISOString().slice(0, 10);
  const effectiveTasks =
    tasks.length > 0
      ? tasks
      : TWO_HOURLY_SHIFT_TEMPLATE.map((tpl) => ({
          id: tpl.id,
          task_date: todayIso,
          scheduled_time: tpl.scheduled_time,
          task_label: tr(tpl.task_label, tpl.task_label_hi),
          completion_status: 'Pending',
          actual_completion_time: '',
          nurse_remarks: '',
          exception_reason: '',
        }));
  const completedTaskCount = effectiveTasks.filter(
    (t: any) => t.completion_status === 'Completed' || t.status === 'Completed'
  ).length;

  return (
    <WorkspaceShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#214C38] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />{' '}
            {isStaff ? tr('Back to Admin Duties & Assignments', 'एडमिन ड्यूटी पर वापस') : tr('Back to My Duties', 'मेरी ड्यूटी पर वापस')}
          </Link>
          {isStaff && (
            <button
              type="button"
              disabled={exportBusy}
              onClick={() => void handleLoadFamilyExport()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#214C38]/30 bg-white px-3.5 text-xs font-semibold text-[#214C38] hover:bg-[#E4F1E7] disabled:opacity-60 cursor-pointer"
            >
              {exportBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileJson className="h-3.5 w-3.5" />}
              {tr('Family-Ready Care Export', 'परिवार हेतु केयर एक्सपोर्ट')}
            </button>
          )}
        </div>

        <SectionHeader
          title={`${tr('Shift Care Workspace', 'शिफ्ट केयर वर्कस्पेस')} · ${assignment.assignment_ref}`}
          subtitle={`${assignment.duty_title || assignment.care_category} · ${assignment.general_location}, ${assignment.city} · ${tr('Patient Ref', 'मरीज़ संदर्भ')}: ${assignment.patient_ref_code}`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={assignment.status} />
              {assignment.risk_classification && <StatusBadge status={assignment.risk_classification} />}
            </div>
          }
        />

        {notice && <InlineNotice tone={notice.tone}>{notice.text}</InlineNotice>}

        {isClinicalReviewer && (
          <InlineNotice tone="info" title={tr('Clinical Reviewer Read-Only Oversight', 'क्लिनिकल समीक्षक रीड-ओनली मोड')}>
            {tr(
              'You are inspecting this assignment workspace in read-only clinical governance mode. Unusual vitals, task exceptions, and incident logs are surfaced for review.',
              'आप रीड-ओनली क्लिनिकल मोड में इस असाइनमेंट की समीक्षा कर रहे हैं।'
            )}
          </InlineNotice>
        )}

        {!isStaff && !canWrite && (
          <InlineNotice tone="info" title={`${tr('Assignment Status', 'असाइनमेंट स्थिति')}: ${assignment.status}`}>
            {tr(
              '2-hourly task check-offs, quick vitals entry, and shift notes unlock automatically once Admin activates this shift ("Active").',
              'एडमिन द्वारा शिफ्ट को "Active" करते ही 2-घंटे के कार्य और वाइटल्स लॉग अपने-आप सक्रिय हो जाएंगे।'
            )}
          </InlineNotice>
        )}

        {/* Workspace Navigation Tabs (Shift-Friendly Touch Targets) */}
        <div className="flex gap-2 overflow-x-auto border-b border-[#DCE8DF] pb-3">
          {[
            {
              id: 'tasks',
              label: `${tr('2-Hourly Tasks', '2-घंटे के कार्य')} (${completedTaskCount}/${effectiveTasks.length})`,
              icon: ClipboardList,
            },
            {
              id: 'vitals',
              label: `${tr('Quick Vitals', 'त्वरित वाइटल्स')} (${vitals.length})`,
              icon: HeartPulse,
            },
            {
              id: 'overview',
              label: tr('Duty & Care Plan', 'ड्यूटी व केयर प्लान'),
              icon: ShieldCheck,
            },
            {
              id: 'notes',
              label: `${tr('Shift Notes', 'शिफ्ट नोट्स')} (${notes.length})`,
              icon: FileText,
            },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'border-[#214C38] bg-[#214C38] text-white'
                    : 'border-[#DCE8DF] bg-white text-[#4A5A52] hover:bg-[#F8F7F1]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* SECTION A: DUTY OVERVIEW & CARE PLAN */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-8">
              <SurfaceCard className="p-5">
                <h2 className="text-base font-bold text-[#172B4D]">Assigned Duty Schedule & Parameters</h2>
                <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">Assignment Reference / Patient Ref</p>
                    <p className="mt-0.5 font-mono font-bold text-[#172B4D]">
                      {assignment.assignment_ref} • {assignment.patient_ref_code}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">Assigned Nurse</p>
                    <p className="mt-0.5 font-bold text-[#172B4D]">
                      {assignment.nurse_name} ({assignment.nurse_application_id || `ID #${assignment.nurse_id}`})
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">Care Category & Mode</p>
                    <p className="mt-0.5 font-bold text-[#172B4D]">
                      {assignment.care_category} • {assignment.care_mode}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">General Location</p>
                    <p className="mt-0.5 font-bold text-[#172B4D]">
                      {assignment.general_location}, {assignment.city}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">Shift Timing & Frequency</p>
                    <p className="mt-0.5 font-bold text-[#172B4D]">
                      {assignment.shift_timing} • {assignment.duty_frequency}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">Assignment Window & Compensation</p>
                    <p className="mt-0.5 font-bold text-[#172B4D]">
                      {assignment.start_date} to {assignment.end_date} • {assignment.compensation_display}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="rounded-lg border border-slate-200 p-3.5 text-xs">
                    <p className="font-bold text-[#172B4D]">Authorised Patient-Care Plan</p>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#4A5D75]">
                      {assignment.care_plan?.summary || assignment.authorised_care_summary}
                    </p>
                  </div>
                  {assignment.care_plan?.shiftInstructions && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                      <p className="font-bold text-[#172B4D]">Shift Instructions & Protocol</p>
                      <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#4A5D75]">
                        {assignment.care_plan.shiftInstructions}
                      </p>
                    </div>
                  )}
                </div>
              </SurfaceCard>

              {/* Emergency Escalation Box */}
              <SurfaceCard className="border-red-200 bg-red-50/40 p-5">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-red-900">Emergency Escalation Instructions</h3>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-red-900/90">
                      {assignment.emergency_escalation_instructions}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-red-900">
                      <span className="inline-flex items-center gap-1">
                        <PhoneCall className="h-3.5 w-3.5" /> {assignment.admin_support_contact}
                      </span>
                      {!isStaff && (
                        <Link href="/nurse/help" className="inline-flex items-center gap-1 underline">
                          <HelpCircle className="h-3.5 w-3.5" /> Open Maruti Dreamkits Support Desk
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </SurfaceCard>

              {/* Admin-Only Care Plan Configuration Editor */}
              {isAdmin && (
                <SurfaceCard className="p-5">
                  <h3 className="text-sm font-bold text-[#172B4D]">Admin: Configure Authorised Care Plan & Escalation</h3>
                  <form onSubmit={(e) => void handleAdminSaveCarePlan(e)} className="mt-3 space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Authorised Care Summary *</label>
                      <textarea
                        rows={2}
                        required
                        value={planForm.authorised_care_summary}
                        onChange={(e) => setPlanForm({ ...planForm, authorised_care_summary: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Shift Instructions</label>
                      <textarea
                        rows={2}
                        value={planForm.shift_instructions}
                        onChange={(e) => setPlanForm({ ...planForm, shift_instructions: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#172B4D]">
                        Emergency Escalation Instructions *
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={planForm.emergency_escalation_instructions}
                        onChange={(e) => setPlanForm({ ...planForm, emergency_escalation_instructions: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Admin Support Contact</label>
                      <input
                        type="text"
                        value={planForm.admin_support_contact}
                        onChange={(e) => setPlanForm({ ...planForm, admin_support_contact: e.target.value })}
                        className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={planBusy}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#145DA0] px-4 text-xs font-semibold text-white hover:bg-[#0F487D] disabled:opacity-60"
                    >
                      {planBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save Care Plan Updates
                    </button>
                  </form>
                </SurfaceCard>
              )}
            </div>

            {/* Right Column: Lifecycle Controls + Status History */}
            <div className="space-y-5 lg:col-span-4">
              {isAdmin && (
                <SurfaceCard className="p-5">
                  <h3 className="text-sm font-bold text-[#172B4D]">Admin: Assignment Lifecycle Control</h3>
                  <p className="mt-1 text-xs text-[#4A5D75]">
                    Setting status to <strong>Active</strong> unlocks clinical logging for the assigned nurse. Setting <strong>Completed, Cancelled, On Hold, or Disputed</strong> revokes normal workspace access.
                  </p>
                  <form onSubmit={(e) => void handleAdminStatusUpdate(e)} className="mt-3 space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#172B4D]">New Lifecycle Status</label>
                      <select
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold"
                      >
                        {(meta?.assignmentStatuses || [
                          'Confirmed',
                          'Upcoming',
                          'Active',
                          'On Hold',
                          'Completed',
                          'Cancelled',
                          'Disputed',
                        ]).map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#172B4D]">Mandatory Status Reason *</label>
                      <textarea
                        rows={2}
                        required
                        minLength={4}
                        value={statusReason}
                        onChange={(e) => setStatusReason(e.target.value)}
                        placeholder="Record clear reason logged in status history & audit trail..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={statusBusy || nextStatus === assignment.status}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#1BA39C] px-4 text-xs font-semibold text-white hover:bg-[#158882] disabled:opacity-50"
                    >
                      {statusBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Update Assignment Status
                    </button>
                  </form>
                </SurfaceCard>
              )}

              <SurfaceCard className="p-5">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#172B4D]">
                  <History className="h-4 w-4 text-[#145DA0]" /> Assignment Status History
                </h3>
                {statusHistory.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No lifecycle transitions logged yet.</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {statusHistory.map((h: any) => (
                      <div key={h.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {h.previous_status ? (
                            <>
                              <span className="font-semibold text-slate-500">{h.previous_status}</span>
                              <span className="text-slate-400">→</span>
                            </>
                          ) : null}
                          <StatusBadge status={h.new_status} />
                        </div>
                        <p className="mt-1.5 text-[#4A5D75]">{h.reason}</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {h.changed_by_name} ({h.changed_by_role}) • {new Date(h.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            </div>
          </div>
        )}

        {/* SECTION B: 2-HOURLY SHIFT TASKS (LARGE ONE-TAP CHECKBOXES) */}
        {tab === 'tasks' && (
          <div className="space-y-4">
            {isAdmin && (
              <SurfaceCard className="p-4 sm:p-5">
                <h3 className="text-sm font-bold text-[#29332D]">
                  {tr('Admin: Add Configured Shift Task', 'एडमिन: शिफ्ट कार्य जोड़ें')}
                </h3>
                <form onSubmit={(e) => void handleAddAdminTask(e)} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <select
                    value={newTask.task_key}
                    onChange={(e) => {
                      const found = taskCatalog.find((c) => c.key === e.target.value);
                      setNewTask((prev) => ({
                        ...prev,
                        task_key: e.target.value,
                        task_label: found?.label || prev.task_label,
                        scheduled_time: found?.defaultTime || prev.scheduled_time,
                      }));
                    }}
                    className="h-10 rounded-xl border border-[#DCE8DF] bg-white px-3 text-xs"
                  >
                    {taskCatalog.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <VoiceInputWrapper
                    value={newTask.task_label}
                    onChange={(val) => setNewTask((prev) => ({ ...prev, task_label: val }))}
                  >
                    <input
                      type="text"
                      required
                      value={newTask.task_label}
                      onChange={(e) => setNewTask({ ...newTask, task_label: e.target.value })}
                      placeholder="Task activity name"
                      className="h-10 w-full rounded-xl border border-[#DCE8DF] px-3 text-xs"
                    />
                  </VoiceInputWrapper>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      required
                      value={newTask.task_date}
                      onChange={(e) => setNewTask({ ...newTask, task_date: e.target.value })}
                      className="h-10 flex-1 rounded-xl border border-[#DCE8DF] px-2 text-xs"
                    />
                    <input
                      type="time"
                      required
                      value={newTask.scheduled_time}
                      onChange={(e) => setNewTask({ ...newTask, scheduled_time: e.target.value })}
                      className="h-10 w-24 rounded-xl border border-[#DCE8DF] px-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={addTaskBusy}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-bold text-white hover:bg-[#193B2B] cursor-pointer"
                  >
                    {addTaskBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                    {tr('Add Task', 'कार्य जोड़ें')}
                  </button>
                </form>
              </SurfaceCard>
            )}

            {!clinicalUnlocked ? (
              <SurfaceCard className="p-8 text-center text-xs text-[#5A6C62]">
                {tr(
                  '2-hourly shift tasks unlock once Maruti Dreamkits Admin sets this assignment to Active.',
                  'एडमिन द्वारा असाइनमेंट सक्रिय करते ही 2-घंटे के कार्य अनलॉक हो जाएंगे।'
                )}
              </SurfaceCard>
            ) : (
              <>
                {/* Shift Checklist Progress Bar */}
                <SurfaceCard className="border-[#C5DEC9] bg-[#E4F1E7]/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#29332D]">
                        {tr('2-Hourly Shift Care Checklist', '2-घंटे की शिफ्ट देखभाल चेकलिस्ट')}
                      </p>
                      <p className="text-xs text-[#4A5A52]">
                        {tr(
                          'Tap any row checkbox once to mark completed with timestamp, or open Notes for exceptions.',
                          'समय के साथ पूर्ण चिह्नित करने के लिए चेकबॉक्स पर एक बार टैप करें।'
                        )}
                      </p>
                    </div>
                    <span className="font-mono text-base font-extrabold text-[#214C38] tabular-nums">
                      {completedTaskCount} / {effectiveTasks.length} {tr('Done', 'पूर्ण')}
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/80">
                    <div
                      className="h-full rounded-full bg-[#214C38] transition-all duration-300"
                      style={{
                        width: `${effectiveTasks.length ? Math.round((completedTaskCount / effectiveTasks.length) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </SurfaceCard>

                <div className="space-y-2.5">
                  {effectiveTasks.map((t: any) => {
                    const isEditing = editingTaskId === t.id;
                    const isDone = t.completion_status === 'Completed' || t.status === 'Completed';
                    const isToggling = quickToggleId === t.id;
                    return (
                      <SurfaceCard
                        key={t.id}
                        className={`p-3.5 sm:p-4 transition-colors ${
                          isDone ? 'border-[#C5DEC9] bg-[#E4F1E7]/35' : 'border-[#DCE8DF] bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {/* Large 44px+ One-Tap Checkbox */}
                          <button
                            type="button"
                            disabled={!canWrite || isToggling}
                            onClick={() => void handleQuickToggleTask(t)}
                            aria-label={isDone ? 'Mark task pending' : 'Mark task completed'}
                            className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                              isDone
                                ? 'border-[#214C38] bg-[#214C38] text-white'
                                : 'border-[#8EAA91] bg-[#F8F7F1] text-transparent hover:border-[#214C38] hover:bg-[#E4F1E7]'
                            }`}
                          >
                            {isToggling ? (
                              <Loader2 className="h-5 w-5 animate-spin text-[#214C38]" />
                            ) : (
                              <CheckCircle2 className={`h-6 w-6 ${isDone ? 'text-white' : 'text-[#8EAA91]/40'}`} />
                            )}
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-md bg-[#F8F7F1] px-2 py-0.5 font-mono text-xs font-bold text-[#214C38] tabular-nums">
                                  <Clock className="h-3 w-3" /> {t.scheduled_time}
                                </span>
                                <StatusBadge status={t.completion_status || 'Pending'} />
                                {t.actual_completion_time && (
                                  <span className="font-mono text-xs font-medium text-[#214C38] tabular-nums">
                                    ✓ {t.actual_completion_time}
                                  </span>
                                )}
                              </div>

                              {canWrite && !isEditing && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTaskId(t.id);
                                    setTaskDraft({
                                      completion_status: t.completion_status === 'Pending' ? 'Completed' : t.completion_status,
                                      actual_completion_time: t.actual_completion_time || new Date().toTimeString().slice(0, 5),
                                      nurse_remarks: t.nurse_remarks || '',
                                      exception_reason: t.exception_reason || '',
                                    });
                                  }}
                                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-[#DCE8DF] bg-white px-2.5 text-xs font-semibold text-[#29332D] hover:bg-[#F8F7F1] cursor-pointer"
                                >
                                  {tr('Notes / Exception', 'नोट / अपवाद')}
                                </button>
                              )}
                            </div>

                            <h4
                              className={`mt-1.5 text-sm font-bold sm:text-base ${
                                isDone ? 'text-[#214C38] line-through decoration-[#8EAA91]' : 'text-[#29332D]'
                              }`}
                            >
                              {t.task_label}
                            </h4>

                            {t.nurse_remarks && (
                              <p className="mt-1 text-xs text-[#4A5A52]">
                                <strong>{tr('Remarks', 'टिप्पणी')}:</strong> {t.nurse_remarks}
                              </p>
                            )}
                            {t.exception_reason && (
                              <p className="mt-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                                <strong>{tr('Exception', 'अपवाद')}:</strong> {t.exception_reason}
                              </p>
                            )}
                          </div>
                        </div>

                        {canWrite && isEditing && (
                          <div className="mt-3 space-y-3 rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3.5">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <label className="mb-1 block text-xs font-semibold text-[#29332D]">
                                  {tr('Completion Status', 'स्थिति')}
                                </label>
                                <select
                                  value={taskDraft.completion_status}
                                  onChange={(e) => setTaskDraft({ ...taskDraft, completion_status: e.target.value })}
                                  className="h-10 w-full rounded-xl border border-[#DCE8DF] bg-white px-3 text-xs font-semibold"
                                >
                                  {(meta?.careTaskStatuses || [
                                    'Pending',
                                    'Completed',
                                    'Partially Completed',
                                    'Not Completed',
                                    'Skipped - Exception',
                                  ]).map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="mb-1 block text-xs font-semibold text-[#29332D]">
                                  {tr('Actual Time', 'वास्तविक समय')}
                                </label>
                                <input
                                  type="time"
                                  value={taskDraft.actual_completion_time}
                                  onChange={(e) => setTaskDraft({ ...taskDraft, actual_completion_time: e.target.value })}
                                  className="h-10 w-full rounded-xl border border-[#DCE8DF] bg-white px-3 text-xs"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-[#29332D]">
                                {tr('Nurse Remarks', 'नर्स टिप्पणी')}
                              </label>
                              <VoiceInputWrapper
                                value={taskDraft.nurse_remarks}
                                onChange={(val) => setTaskDraft((prev) => ({ ...prev, nurse_remarks: val }))}
                              >
                                <input
                                  type="text"
                                  value={taskDraft.nurse_remarks}
                                  onChange={(e) => setTaskDraft({ ...taskDraft, nurse_remarks: e.target.value })}
                                  placeholder={tr(
                                    'Patient tolerated well, completed as instructed...',
                                    'मरीज़ की स्थिति सामान्य रही, निर्देशानुसार पूर्ण...'
                                  )}
                                  className="h-10 w-full rounded-xl border border-[#DCE8DF] bg-white px-3 text-xs"
                                />
                              </VoiceInputWrapper>
                            </div>
                            {(taskDraft.completion_status === 'Not Completed' ||
                              taskDraft.completion_status === 'Skipped - Exception') && (
                              <div>
                                <label className="mb-1 block text-xs font-semibold text-amber-900">
                                  {tr('Exception Reason * (notifies Admin)', 'अपवाद का कारण * (एडमिन को सूचित)')}
                                </label>
                                <VoiceInputWrapper
                                  value={taskDraft.exception_reason}
                                  onChange={(val) => setTaskDraft((prev) => ({ ...prev, exception_reason: val }))}
                                  align="top"
                                  showLabels
                                >
                                  <textarea
                                    rows={2}
                                    value={taskDraft.exception_reason}
                                    onChange={(e) => setTaskDraft({ ...taskDraft, exception_reason: e.target.value })}
                                    placeholder="Explain why this activity could not be completed..."
                                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs"
                                  />
                                </VoiceInputWrapper>
                              </div>
                            )}
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingTaskId(null)}
                                className="h-9 rounded-xl border border-[#DCE8DF] bg-white px-3.5 text-xs font-semibold text-[#4A5A52] cursor-pointer"
                              >
                                {tr('Cancel', 'रद्द करें')}
                              </button>
                              <button
                                type="button"
                                disabled={taskBusy}
                                onClick={() =>
                                  void handleSaveTask(t.id, {
                                    task_label: t.task_label,
                                    scheduled_time: t.scheduled_time,
                                    task_date: t.task_date,
                                  })
                                }
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-bold text-white hover:bg-[#193B2B] cursor-pointer"
                              >
                                {taskBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                {tr('Save Entry', 'सहेजें')}
                              </button>
                            </div>
                          </div>
                        )}
                      </SurfaceCard>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* SECTION C: QUICK SHIFT VITALS (BP, PULSE, SPO2, TEMP) WITH AUTO OUT-OF-RANGE WARNINGS */}
        {tab === 'vitals' && (
          <div className="space-y-4">
            {canWrite && (
              <SurfaceCard className="border-[#C5DEC9] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-bold text-[#29332D]">
                      <HeartPulse className="h-5 w-5 text-[#214C38]" />
                      {tr('Quick Shift Vitals Entry', 'त्वरित शिफ्ट वाइटल्स दर्ज करें')}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#5A6C62]">
                      {tr(
                        'Enter any combination of BP, Pulse, SpO2, or Temp. Out-of-range values trigger instant safety warnings.',
                        'बीपी, पल्स, SpO2 या तापमान दर्ज करें। असामान्य मान पर तुरंत सुरक्षा चेतावनी दिखेगी।'
                      )}
                    </p>
                  </div>
                </div>

                <form onSubmit={(e) => void handleSaveQuickVitals(e)} className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {/* Blood Pressure (Sys / Dia) */}
                    <div
                      className={`rounded-xl border p-3 transition-colors ${
                        liveVitalWarnings.some((w) => w.field === 'BP')
                          ? 'border-amber-400 bg-amber-50/70'
                          : 'border-[#DCE8DF] bg-[#F8F7F1]'
                      }`}
                    >
                      <label className="block text-xs font-bold text-[#29332D]">
                        {tr('Blood Pressure (mmHg)', 'ब्लड प्रेशर (mmHg)')}
                      </label>
                      <p className="text-[11px] text-[#5A6C62]">{tr('Normal: 90–139 / 60–89', 'सामान्य: 90–139 / 60–89')}</p>
                      <div className="mt-2 flex items-center gap-1.5">
                        <input
                          type="number"
                          inputMode="numeric"
                          min={40}
                          max={260}
                          placeholder="120"
                          value={quickVitals.bpSys}
                          onChange={(e) => setQuickVitals((p) => ({ ...p, bpSys: e.target.value }))}
                          aria-label="Systolic BP"
                          className="h-12 w-full rounded-xl border border-[#DCE8DF] bg-white px-2.5 text-center font-mono text-base font-bold text-[#29332D] tabular-nums focus:border-[#214C38] focus:outline-none"
                        />
                        <span className="font-mono text-lg font-bold text-[#5A6C62]">/</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={30}
                          max={160}
                          placeholder="80"
                          value={quickVitals.bpDia}
                          onChange={(e) => setQuickVitals((p) => ({ ...p, bpDia: e.target.value }))}
                          aria-label="Diastolic BP"
                          className="h-12 w-full rounded-xl border border-[#DCE8DF] bg-white px-2.5 text-center font-mono text-base font-bold text-[#29332D] tabular-nums focus:border-[#214C38] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Pulse Rate */}
                    <div
                      className={`rounded-xl border p-3 transition-colors ${
                        liveVitalWarnings.some((w) => w.field === 'Pulse')
                          ? 'border-amber-400 bg-amber-50/70'
                          : 'border-[#DCE8DF] bg-[#F8F7F1]'
                      }`}
                    >
                      <label className="block text-xs font-bold text-[#29332D]">
                        {tr('Pulse (bpm)', 'पल्स (bpm)')}
                      </label>
                      <p className="text-[11px] text-[#5A6C62]">{tr('Normal: 60–100 bpm', 'सामान्य: 60–100 bpm')}</p>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={20}
                        max={220}
                        placeholder="76"
                        value={quickVitals.pulse}
                        onChange={(e) => setQuickVitals((p) => ({ ...p, pulse: e.target.value }))}
                        className="mt-2 h-12 w-full rounded-xl border border-[#DCE8DF] bg-white px-3 text-center font-mono text-base font-bold text-[#29332D] tabular-nums focus:border-[#214C38] focus:outline-none"
                      />
                    </div>

                    {/* SpO2 */}
                    <div
                      className={`rounded-xl border p-3 transition-colors ${
                        liveVitalWarnings.some((w) => w.field === 'SpO2')
                          ? 'border-red-400 bg-red-50/70'
                          : 'border-[#DCE8DF] bg-[#F8F7F1]'
                      }`}
                    >
                      <label className="block text-xs font-bold text-[#29332D]">
                        {tr('SpO2 (%)', 'ऑक्सीजन SpO2 (%)')}
                      </label>
                      <p className="text-[11px] text-[#5A6C62]">{tr('Normal: 95–100%', 'सामान्य: 95–100%')}</p>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={50}
                        max={100}
                        placeholder="98"
                        value={quickVitals.spo2}
                        onChange={(e) => setQuickVitals((p) => ({ ...p, spo2: e.target.value }))}
                        className="mt-2 h-12 w-full rounded-xl border border-[#DCE8DF] bg-white px-3 text-center font-mono text-base font-bold text-[#29332D] tabular-nums focus:border-[#214C38] focus:outline-none"
                      />
                    </div>

                    {/* Temperature */}
                    <div
                      className={`rounded-xl border p-3 transition-colors ${
                        liveVitalWarnings.some((w) => w.field === 'Temp')
                          ? 'border-amber-400 bg-amber-50/70'
                          : 'border-[#DCE8DF] bg-[#F8F7F1]'
                      }`}
                    >
                      <label className="block text-xs font-bold text-[#29332D]">
                        {tr('Temperature (°F)', 'तापमान (°F)')}
                      </label>
                      <p className="text-[11px] text-[#5A6C62]">{tr('Normal: 96.5–100.3°F', 'सामान्य: 96.5–100.3°F')}</p>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        min={90}
                        max={108}
                        placeholder="98.4"
                        value={quickVitals.temp}
                        onChange={(e) => setQuickVitals((p) => ({ ...p, temp: e.target.value }))}
                        className="mt-2 h-12 w-full rounded-xl border border-[#DCE8DF] bg-white px-3 text-center font-mono text-base font-bold text-[#29332D] tabular-nums focus:border-[#214C38] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Live Automatic Out-of-Range Clinical Warnings */}
                  {liveVitalWarnings.length > 0 && (
                    <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-900">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                        {tr('Automatic Out-of-Range Alert', 'असामान्य वाइटल चेतावनी')}
                      </p>
                      <ul className="space-y-1 text-xs font-medium text-amber-950">
                        {liveVitalWarnings.map((w) => (
                          <li key={w.field} className={w.urgent ? 'font-bold text-red-800' : ''}>
                            • {w.message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <VoiceInputWrapper
                      value={quickVitals.remarks}
                      onChange={(val) => setQuickVitals((p) => ({ ...p, remarks: val }))}
                      className="flex-1"
                    >
                      <input
                        type="text"
                        value={quickVitals.remarks}
                        onChange={(e) => setQuickVitals((p) => ({ ...p, remarks: e.target.value }))}
                        placeholder={tr(
                          'Optional shift note (e.g., Patient resting comfortably, seated)...',
                          'वैकल्पिक शिफ्ट नोट (जैसे: मरीज़ आराम से बैठा है)...'
                        )}
                        className="h-12 w-full rounded-xl border border-[#DCE8DF] bg-white px-3.5 text-sm text-[#29332D] focus:border-[#214C38] focus:outline-none"
                      />
                    </VoiceInputWrapper>
                    <button
                      type="submit"
                      disabled={quickVitalBusy}
                      className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#214C38] px-6 text-sm font-bold text-white shadow-sm hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
                    >
                      {quickVitalBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
                      {tr('Save Shift Vitals', 'शिफ्ट वाइटल्स सहेजें')}
                    </button>
                  </div>
                </form>

                {/* Collapsible Other Vital Parameter (Blood Sugar, Resp Rate, Intake/Output) */}
                <details className="mt-4 rounded-xl border border-[#DCE8DF] bg-[#F8F7F1]/60 p-3">
                  <summary className="cursor-pointer text-xs font-bold text-[#214C38]">
                    {tr('+ Log Other Parameter (Blood Sugar, Respiratory Rate, Intake/Output)', '+ अन्य पैरामीटर दर्ज करें (ब्लड शुगर, श्वसन दर, इनटेक/आउटपुट)')}
                  </summary>
                  <form onSubmit={(e) => void handleRecordVital(e)} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#29332D]">Parameter</label>
                      <select
                        value={vitalForm.vital_type}
                        onChange={(e) => {
                          const found = vitalCatalog.find((v) => v.key === e.target.value);
                          setVitalForm((prev) => ({
                            ...prev,
                            vital_type: e.target.value,
                            vital_label: found?.label || prev.vital_label,
                            unit: found?.unit || '',
                          }));
                        }}
                        className="h-10 w-full rounded-xl border border-[#DCE8DF] bg-white px-3 text-xs font-semibold"
                      >
                        {vitalCatalog.map((v) => (
                          <option key={v.key} value={v.key}>
                            {v.label} {v.unit ? `(${v.unit})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#29332D]">
                        Value {vitalForm.unit ? `(${vitalForm.unit})` : ''}
                      </label>
                      <input
                        type="text"
                        required
                        value={vitalForm.recorded_value}
                        onChange={(e) => setVitalForm({ ...vitalForm, recorded_value: e.target.value })}
                        placeholder={vitalCatalog.find((v) => v.key === vitalForm.vital_type)?.placeholder || 'Enter value'}
                        className="h-10 w-full rounded-xl border border-[#DCE8DF] bg-white px-3 font-mono text-xs"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        disabled={vitalBusy}
                        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-bold text-white hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
                      >
                        {vitalBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {tr('Add Reading', 'रीडिंग जोड़ें')}
                      </button>
                    </div>
                  </form>
                </details>
              </SurfaceCard>
            )}

            {!clinicalUnlocked ? (
              <SurfaceCard className="p-8 text-center text-xs text-[#5A6C62]">
                {tr('Vital sign logs unlock once this assignment is Active.', 'असाइनमेंट सक्रिय होने पर वाइटल लॉग खुल जाएंगे।')}
              </SurfaceCard>
            ) : vitals.length === 0 ? (
              <SurfaceCard className="p-8 text-center text-xs text-[#5A6C62]">
                {tr('No vital signs recorded on this shift yet.', 'इस शिफ्ट में अभी कोई वाइटल दर्ज नहीं है।')}
              </SurfaceCard>
            ) : (
              <div className="space-y-2.5">
                {vitals.map((v: any) => (
                  <SurfaceCard
                    key={v.id}
                    className={`p-4 ${v.is_unusual ? 'border-amber-300 bg-amber-50/45' : 'border-[#DCE8DF]'}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#29332D]">{v.vital_label}</span>
                        <span className="rounded-lg bg-[#E4F1E7] px-2.5 py-0.5 font-mono text-sm font-extrabold text-[#214C38] tabular-nums">
                          {v.recorded_value} {v.unit}
                        </span>
                        {Boolean(v.is_unusual) && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                            <AlertTriangle className="h-3 w-3" /> {tr('Out-of-Range Flag', 'असामान्य मान')}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-[#5A6C62] tabular-nums">
                        {v.recorded_date} {v.recorded_time}
                        {v.nurse_name ? ` · ${v.nurse_name}` : ''}
                      </span>
                    </div>
                    {v.flag_reason && (
                      <p className="mt-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs text-amber-900">
                        {v.flag_reason}
                      </p>
                    )}
                    {v.remarks && (
                      <p className="mt-1.5 text-xs text-[#4A5A52]">
                        <strong>{tr('Remarks', 'टिप्पणी')}:</strong> {v.remarks}
                      </p>
                    )}
                  </SurfaceCard>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION D: IMMUTABLE CARE NOTES & AMENDMENT HISTORY */}
        {tab === 'notes' && (
          <div className="space-y-4">
            <InlineNotice tone="info" title="Immutable Clinical Care Documentation">
              Primary care notes cannot be edited or deleted once saved. To clarify or correct an earlier entry, use <strong>Add Amendment</strong> — both the original record and amendment trail remain preserved for clinical governance.
            </InlineNotice>

            {canWrite && (
              <SurfaceCard className="p-5">
                <h3 className="text-sm font-bold text-[#172B4D]">Add Clinical Care Note / Shift Handover / Incident</h3>
                <form onSubmit={(e) => void handleCreateNote(e)} className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <select
                      value={noteForm.note_type}
                      onChange={(e) => setNoteForm({ ...noteForm, note_type: e.target.value })}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold"
                    >
                      {CARE_NOTE_TYPES.map((nt) => (
                        <option key={nt} value={nt}>
                          {nt}
                        </option>
                      ))}
                    </select>
                    <VoiceInputWrapper
                      value={noteForm.title}
                      onChange={(val) => setNoteForm((prev) => ({ ...prev, title: val }))}
                      className="sm:col-span-2"
                    >
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={noteForm.title}
                        onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                        placeholder="Concise heading (e.g., Morning Shift Handover, Dressing Observation)..."
                        className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                      />
                    </VoiceInputWrapper>
                  </div>
                  <VoiceInputWrapper
                    value={noteForm.content}
                    onChange={(val) => setNoteForm((prev) => ({ ...prev, content: val }))}
                    align="top"
                    showLabels
                  >
                    <textarea
                      rows={3}
                      required
                      minLength={6}
                      value={noteForm.content}
                      onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                      placeholder="Record factual clinical observations, care updates, handover details, or incidents..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </VoiceInputWrapper>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#29332D]">
                      <input
                        type="checkbox"
                        checked={
                          noteForm.requires_admin_attention ||
                          noteForm.note_type === 'Incident' ||
                          noteForm.note_type === 'Admin Attention'
                        }
                        onChange={(e) => setNoteForm({ ...noteForm, requires_admin_attention: e.target.checked })}
                        className="h-4 w-4 rounded border-[#DCE8DF] text-[#214C38]"
                      />
                      Escalate for Maruti Dreamkits Admin & Clinical Reviewer Attention
                    </label>
                    <button
                      type="submit"
                      disabled={noteBusy}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-bold text-white hover:bg-[#193B2B] disabled:opacity-60 cursor-pointer"
                    >
                      {noteBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save Immutable Note
                    </button>
                  </div>
                </form>
              </SurfaceCard>
            )}

            {!clinicalUnlocked ? (
              <SurfaceCard className="p-8 text-center text-xs text-slate-500">
                Care notes unlock once this assignment is Active.
              </SurfaceCard>
            ) : notes.length === 0 ? (
              <SurfaceCard className="p-8 text-center text-xs text-slate-500">
                No clinical care notes or handover entries recorded yet.
              </SurfaceCard>
            ) : (
              <div className="space-y-4">
                {notes.map((n: any) => (
                  <SurfaceCard
                    key={n.id}
                    className={`p-5 ${n.is_incident ? 'border-red-300 bg-red-50/20' : n.requires_admin_attention ? 'border-amber-300 bg-amber-50/20' : ''}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={n.note_type} />
                          {Boolean(n.requires_admin_attention) && (
                            <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                              Escalated to Admin
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                            <Lock className="h-3 w-3" /> Original Immutable Entry
                          </span>
                        </div>
                        <h4 className="mt-1.5 text-sm font-bold text-[#172B4D]">{n.title}</h4>
                        <p className="text-[11px] text-slate-500">
                          {n.author_name} ({n.author_role}) • {new Date(n.created_at).toLocaleString()}
                        </p>
                      </div>
                      {(canWrite || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => {
                            setAmendNote(n);
                            setAmendReason('');
                            setAmendContent('');
                          }}
                          className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
                        >
                          Add Amendment
                        </button>
                      )}
                    </div>

                    <p className="mt-3 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-[#172B4D]">
                      {n.content}
                    </p>

                    {n.amendments?.length > 0 && (
                      <div className="mt-3 space-y-2 border-l-2 border-[#145DA0] pl-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#145DA0]">
                          Amendment History ({n.amendments.length})
                        </p>
                        {n.amendments.map((am: any) => (
                          <div key={am.id} className="rounded-lg border border-blue-200 bg-[#F0F7FC] p-3 text-xs">
                            <p className="font-semibold text-[#145DA0]">
                              Amended by {am.amended_by_name} ({am.amended_by_role}) •{' '}
                              {new Date(am.created_at).toLocaleString()}
                            </p>
                            <p className="mt-1 text-[11px] font-semibold text-[#172B4D]">
                              Reason: {am.amendment_reason}
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-[#4A5D75]">{am.amended_content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </SurfaceCard>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Append Amendment Modal */}
      {amendNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#172B4D]">Append Care Note Amendment</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Original note "{amendNote.title}" remains permanently locked and preserved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAmendNote(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmitAmendment(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#29332D]">Amendment Reason *</label>
                <VoiceInputWrapper value={amendReason} onChange={setAmendReason}>
                  <input
                    type="text"
                    required
                    minLength={4}
                    value={amendReason}
                    onChange={(e) => setAmendReason(e.target.value)}
                    placeholder="e.g., Clarifying fluid intake timestamp from 10:15 AM to 10:45 AM"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
                  />
                </VoiceInputWrapper>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#29332D]">Amended Clinical Addendum *</label>
                <VoiceInputWrapper value={amendContent} onChange={setAmendContent} align="top" showLabels>
                  <textarea
                    rows={4}
                    required
                    minLength={6}
                    value={amendContent}
                    onChange={(e) => setAmendContent(e.target.value)}
                    placeholder="Write the supplemental or corrected observation..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </VoiceInputWrapper>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAmendNote(null)}
                  className="h-9 rounded-lg border border-[#DCE8DF] bg-white px-4 text-xs font-semibold text-[#29332D]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={amendBusy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#214C38] px-4 text-xs font-semibold text-white hover:bg-[#193B2B]"
                >
                  {amendBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Append Amendment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Family-Ready Structured Data Export Modal (Admin & Clinical Reviewer Only) */}
      {familyPkg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-[#172B4D]">
                  Family-Portal-Ready Structured Data Package ({familyPkg.linkage?.assignmentRef})
                </h3>
                <p className="text-xs text-slate-500">
                  {familyPkg.syncStatus} • Patient Ref: {familyPkg.linkage?.patientRefCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFamilyPkg(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-slate-500">Daily Tasks</p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-[#172B4D]">{familyPkg.dailyTasks?.length || 0}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-slate-500">Vital Records</p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-[#172B4D]">{familyPkg.vitalRecords?.length || 0}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-slate-500">Care Notes</p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-[#172B4D]">{familyPkg.careNotes?.length || 0}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-slate-500">Incidents</p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-red-700">{familyPkg.incidentReports?.length || 0}</p>
                </div>
              </div>
              <pre className="max-h-96 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-4 font-mono text-[11px] leading-relaxed text-emerald-200">
                {JSON.stringify(familyPkg, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </WorkspaceShell>
  );
}
