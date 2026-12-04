import { type FormEvent, useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Eye,
  FileBarChart2,
  HeartPulse,
  Layers,
  Loader2,
  Palette,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { InlineNotice, SurfaceCard } from '@/components/ui-kit';
import { useLanguage } from '@/context/language-context';
import { apiRequest } from '@/lib/api';

const ORG_TYPES = [
  'Homecare Agency',
  'Hospital Homecare Division',
  'Nursing Bureau / Staffing Provider',
  'Senior Living / Assisted Living',
  'Rehabilitation Centre',
  'Other Healthcare Provider',
] as const;

const INTEREST_OPTIONS = [
  'DreamCare OS',
  'White-label Solution',
  'Agency Partnership',
  'Custom Homecare Platform',
] as const;

const SCALE_RANGES = [
  '1 – 25',
  '26 – 100',
  '101 – 500',
  '500+',
  'Planning / Launching Soon',
] as const;

export function DreamCareOsPage() {
  const { tr } = useLanguage();
  const [previewTab, setPreviewTab] = useState<'workspace' | 'vitals' | 'verification'>('workspace');

  // Demo enquiry form state
  const [fullName, setFullName] = useState('');
  const [orgName, setOrgName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [orgType, setOrgType] = useState<string>(ORG_TYPES[0]);
  const [approxPatients, setApproxPatients] = useState<string>(SCALE_RANGES[0]);
  const [approxNurses, setApproxNurses] = useState<string>(SCALE_RANGES[0]);
  const [interestedIn, setInterestedIn] = useState<string>('DreamCare OS');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Hidden honeypot

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<{ enquiryRef: string; message: string } | null>(null);

  // Support deep link hash navigation (#features, #white-label, #ai-intelligence, #demo-form)
  useEffect(() => {
    const hash = window.location.hash.replace('#', '');
    if (hash) {
      if (hash === 'white-label') {
        setInterestedIn('White-label Solution');
      }
      window.setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, []);

  const scrollToSection = (id: string, preselectInterest?: string) => {
    if (preselectInterest) {
      setInterestedIn(preselectInterest);
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/api/enquiries/agency-demo', {
        method: 'POST',
        body: {
          full_name: fullName,
          organisation_name: orgName,
          work_email: workEmail,
          mobile,
          city,
          organisation_type: orgType,
          approx_patients: approxPatients,
          approx_nurses: approxNurses,
          interested_in: interestedIn,
          message,
          website,
        },
      });
      setConfirmation({
        enquiryRef: res.enquiryRef,
        message: res.message,
      });
      setFullName('');
      setOrgName('');
      setWorkEmail('');
      setMobile('');
      setCity('');
      setMessage('');
    } catch (err: any) {
      setError(err?.message || 'Unable to submit your demo enquiry. Please review the form and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const platformFeatures = [
    {
      num: '01',
      title: 'Patient Management',
      status: 'Core Live + Agency Expansion',
      live: true,
      icon: HeartPulse,
      desc: 'Maintain structured care summaries, masked patient references during matching, and authorised care plans with strict role-based confidentiality.',
    },
    {
      num: '02',
      title: 'Nurse & Caregiver Management',
      status: 'Currently Implemented',
      live: true,
      icon: Users,
      desc: 'Onboard nurses with credential verification, document version history, police consent tracking, skill competency reviews, and availability management.',
    },
    {
      num: '03',
      title: 'Care Plan Management',
      status: 'Currently Implemented',
      live: true,
      icon: ClipboardList,
      desc: 'Configure daily tasks, shift instructions, vitals parameters, and emergency escalation protocols per confirmed assignment.',
    },
    {
      num: '04',
      title: 'Daily Care Tracking',
      status: 'Currently Implemented',
      live: true,
      icon: ClipboardCheck,
      desc: 'Track scheduled tasks—physiotherapy, medication assistance, nebulisation, mobility, and hygiene—with completion timestamps and exception notes.',
    },
    {
      num: '05',
      title: 'Vitals Monitoring',
      status: 'Currently Implemented',
      live: true,
      icon: Activity,
      desc: 'Record structured blood pressure, pulse, temperature, SpO2, blood glucose, and respiratory rate logs with automatic out-of-range visibility.',
    },
    {
      num: '06',
      title: 'Reports & Care History',
      status: 'Currently Implemented',
      live: true,
      icon: FileBarChart2,
      desc: 'Preserve immutable shift handover notes, append-only note amendments, assignment status history, and audit-logged operational records.',
    },
    {
      num: '07',
      title: 'Duty & Assignment Management',
      status: 'Currently Implemented',
      live: true,
      icon: CalendarCheck,
      desc: 'Manage masked care opportunities, two-stage eligibility matching, formal duty offers, family agreement confirmation, and full assignment lifecycles.',
    },
    {
      num: '08',
      title: 'Family Visibility',
      status: 'Planned / Consultation Roadmap',
      live: false,
      icon: Eye,
      desc: 'Structured family-facing care updates and authorised milestone summaries designed to keep families informed without exposing internal staff workflows.',
    },
    {
      num: '09',
      title: 'Agency Operations',
      status: 'Planned / Consultation Roadmap',
      live: false,
      icon: Building2,
      desc: 'Multi-branch coordination, agency-specific care catalogues, custom billing workflows, and white-label deployment tailored during agency consultation.',
    },
  ];

  const agencyBenefits = [
    'Replace fragmented spreadsheets and unstructured chat groups with one structured homecare operations system.',
    'Enforce consistent nurse credential checks, document expiry tracking, and clinical competency reviews before high-acuity deployments.',
    'Keep patient identities masked during candidate discovery and restrict sensitive family details strictly to authorised Admin coordinators.',
    'Give assigned nurses a focused daily care workspace for shift tasks, vitals logging, and shift handover notes.',
    'Maintain an auditable record of profile approvals, duty offers, assignment status changes, and care note amendments.',
    'Coordinate short-term recovery shifts, visiting nurse schedules, and long-term 24-hour or live-in assignments in one place.',
    'Separate clinical review recommendations from operational approvals to strengthen care governance.',
    'Build on the same operational foundation powering the Maruti Dreamkits homecare ecosystem.',
  ];

  const whiteLabelOfferings = [
    'Custom domain and agency-branded login experience',
    'Your logo, brand colour palette, and bilingual communication preferences',
    'Branded nurse onboarding, document verification, and shift workspace',
    'Configurable care categories, daily task templates, and vitals checklists',
    'Custom verification rules and risk-based clinical screening criteria',
    'Dedicated Admin operations desk with role-based staff access',
    'Guided rollout, staff training, and commercial scoping via consultation',
  ];

  const futureAiCapabilities = [
    {
      title: 'Vitals Trend Anomaly Highlighting',
      desc: 'Surface longitudinal shifts in recorded SpO2, blood pressure, or temperature for prompt review by clinical coordinators.',
    },
    {
      title: 'Structured Shift Handover Summaries',
      desc: 'Condense completed daily tasks, vitals entries, and observation notes into clear shift-transition briefs.',
    },
    {
      title: 'Care Adherence & Exception Signals',
      desc: 'Identify recurring skipped tasks or delayed routines so care coordinators can review workload or care plan fit.',
    },
    {
      title: 'Documentation Completeness Prompts',
      desc: 'Assist nurses with gentle reminders when required handover notes or configured vitals readings are missing.',
    },
    {
      title: 'Operational Escalation Triage Support',
      desc: 'Help Admin desks prioritise open incidents and admin-attention care notes for faster human follow-up.',
    },
    {
      title: 'Care History Digests for Clinical Reviewers',
      desc: 'Compile chronological assignment summaries to support authorised clinical supervision.',
    },
    {
      title: 'Regional Demand & Skill Readiness Insights',
      desc: 'Aggregate anonymised enquiry and duty patterns to help agencies plan nurse recruitment and training.',
    },
  ];

  return (
    <PublicShell>
      {/* 1. HERO SECTION */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-bold tracking-[0.12em] text-[#1BA39C] uppercase">
                {tr('DreamCare OS · By Maruti Dreamkits', 'DreamCare OS · मारुति ड्रीमकिट्स द्वारा')}
              </p>
              <p className="mt-2 text-sm font-semibold text-[#145DA0]">
                {tr('AI-powered Homecare Management Platform.', 'एआई-सक्षम होमकेयर प्रबंधन प्लेटफॉर्म।')}
              </p>
              <h1 className="mt-3 font-display text-3xl font-extrabold leading-[1.1] tracking-tight text-[#172B4D] sm:text-4xl lg:text-[50px] [text-wrap:balance]">
                {tr('Homecare Operations, Simplified.', 'होमकेयर संचालन, अब सरल।')}
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4A5D75]">
                {tr(
                  'Manage patients, nurses, daily care activities and homecare operations through one connected platform. Built for homecare agencies, nursing bureaus, and hospital homecare teams across India.',
                  'एक ही जुड़े हुए प्लेटफॉर्म के माध्यम से मरीजों, नर्सों, दैनिक देखभाल गतिविधियों और होमकेयर संचालन का प्रबंधन करें।'
                )}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => scrollToSection('demo-form')}
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#145DA0] px-6 text-sm font-bold text-white transition-colors hover:bg-[#0F487D]"
                >
                  {tr('Request a Demo', 'डेमो का अनुरोध करें')}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('features')}
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-sm font-semibold text-[#172B4D] transition-colors hover:bg-slate-50"
                >
                  {tr('Explore Platform Features', 'प्लेटफॉर्म सुविधाएं देखें')}
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-500">
                <span>Role-Based Governance</span>
                <span aria-hidden="true">·</span>
                <span>Nurse Care Workspace</span>
                <span aria-hidden="true">·</span>
                <span>White-Label Ready via Consultation</span>
              </div>
            </div>

            {/* Interactive Workspace Architecture Preview (Grounded strictly in implemented Maruti Dreamkits capabilities) */}
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <p className="font-display text-sm font-bold text-[#172B4D]">DreamCare OS Operational Preview</p>
                    <p className="text-xs text-[#4A5D75]">Interactive walkthrough of live portal workflows</p>
                  </div>
                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    Live Core Workflows
                  </span>
                </div>

                {/* Preview Switcher */}
                <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-200/70 p-1">
                  {[
                    { id: 'workspace', label: '01. Care Tasks' },
                    { id: 'vitals', label: '02. Vitals Log' },
                    { id: 'verification', label: '03. Verification' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPreviewTab(t.id as typeof previewTab)}
                      className={`rounded-lg px-2.5 py-2 text-xs font-bold transition-all ${
                        previewTab === t.id
                          ? 'bg-white text-[#145DA0] shadow-xs'
                          : 'text-[#4A5D75] hover:text-[#172B4D]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Preview Body */}
                <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                  {previewTab === 'workspace' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-semibold text-[#1BA39C]">ASSIGNMENT WORKSPACE · SAMPLE VIEW</p>
                          <p className="font-display text-sm font-bold text-[#172B4D]">
                            Post-Operative Home Recovery · 12-Hour Day Shift
                          </p>
                        </div>
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Active
                        </span>
                      </div>
                      <div className="space-y-2">
                        {[
                          { time: '08:00', task: 'Medication Assistance (Authorised)', status: 'Completed' },
                          { time: '09:00', task: 'Physiotherapy & Assisted Mobility', status: 'Completed' },
                          { time: '12:00', task: 'Seating & Positioning Check', status: 'Pending' },
                        ].map((row) => (
                          <div
                            key={row.task}
                            className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono font-semibold text-slate-500">{row.time}</span>
                              <span className="font-medium text-[#172B4D]">{row.task}</span>
                            </div>
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                                row.status === 'Completed'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {row.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {previewTab === 'vitals' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-semibold text-[#1BA39C]">STRUCTURED VITALS MONITORING · SAMPLE</p>
                          <p className="font-display text-sm font-bold text-[#172B4D]">
                            Timestamped Shift Readings & Escalation Flags
                          </p>
                        </div>
                        <Stethoscope className="h-4 w-4 text-[#145DA0]" />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {[
                          { label: 'Blood Pressure', val: '122/78 mmHg', note: 'Within range' },
                          { label: 'SpO2 Saturation', val: '98 %', note: 'Normal' },
                          { label: 'Pulse Rate', val: '76 bpm', note: 'Stable' },
                          { label: 'Temperature', val: '98.4 °F', note: 'Afebrile' },
                        ].map((v) => (
                          <div key={v.label} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                            <p className="text-[11px] font-medium text-slate-500">{v.label}</p>
                            <p className="mt-1 font-display text-base font-bold text-[#172B4D]">{v.val}</p>
                            <p className="text-[11px] text-emerald-700">{v.note}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {previewTab === 'verification' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-semibold text-[#1BA39C]">GOVERNANCE & MATCHING · LIVE MODULE</p>
                          <p className="font-display text-sm font-bold text-[#172B4D]">
                            Two-Stage Eligibility & Clinical Competency Gate
                          </p>
                        </div>
                        <ShieldCheck className="h-4 w-4 text-[#1BA39C]" />
                      </div>
                      <ul className="space-y-2 text-xs text-[#4A5D75]">
                        <li className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1BA39C]" />
                          <span>Mandatory ID & address document checks with full replacement version history.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1BA39C]" />
                          <span>Risk-based clinical verification rules for high-acuity care (tracheostomy, PEG/Ryles tube, oxygen).</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1BA39C]" />
                          <span>Strict separation between Clinical Reviewer recommendations and Admin assignment confirmation.</span>
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PRODUCT FEATURES (9 CAPABILITIES WITH HONEST STATUS LABELS) */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-[0.12em] text-[#145DA0] uppercase">Platform Capabilities</p>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#172B4D] sm:text-3xl">
              Nine Connected Pillars of Homecare Management
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5D75]">
              DreamCare OS builds on live Maruti Dreamkits operational modules and extends toward full agency
              workflows. Each capability below transparently shows its current implementation status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Currently Implemented
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#145DA0]">
              <span className="h-2 w-2 rounded-full bg-[#145DA0]" />
              Planned / Agency Rollout
            </span>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {platformFeatures.map((feat) => {
            const Icon = feat.icon;
            return (
              <SurfaceCard key={feat.num} className="flex flex-col justify-between p-5 transition-colors hover:border-[#145DA0]/40">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF4FF] text-[#145DA0]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-400">{feat.num}</span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-[#172B4D]">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4A5D75]">{feat.desc}</p>
                </div>
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                      feat.live ? 'text-emerald-700' : 'text-[#145DA0]'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${feat.live ? 'bg-emerald-600' : 'bg-[#145DA0]'}`} />
                    {feat.status}
                  </span>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      </section>

      {/* 3. AGENCY BENEFITS SECTION */}
      <section className="border-y border-slate-200/80 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-bold tracking-[0.12em] text-[#1BA39C] uppercase">For Homecare Agencies</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#172B4D] sm:text-3xl">
                Built for the Business of Homecare.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#4A5D75]">
                Running a homecare agency means balancing caregiver onboarding, clinical risk governance, shift
                continuity, and family trust every single day. DreamCare OS brings operational discipline to every
                stage without adding administrative clutter.
              </p>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => scrollToSection('demo-form', 'Agency Partnership')}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#145DA0] px-5 text-sm font-bold text-white transition-colors hover:bg-[#0F487D]"
                >
                  Discuss Your Agency Requirements
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
              {agencyBenefits.map((benefit, idx) => (
                <div
                  key={benefit}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4"
                >
                  <span className="mt-0.5 font-mono text-xs font-bold text-[#145DA0]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <p className="text-sm leading-relaxed text-[#172B4D]">{benefit}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. WHITE-LABEL OFFERING SECTION */}
      <section id="white-label" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-[#0F2C59] via-[#144272] to-[#0E5A6D] p-6 text-white sm:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.12em] text-teal-200 uppercase">
                <Palette className="h-4 w-4" />
                White-Label Homecare Platform
              </div>
              <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight sm:text-3xl">
                Your Homecare Business. Your Brand. Your Platform.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-200">
                Launch a modern homecare management portal under your own agency brand without spending years
                building clinical workflow software from scratch.
              </p>

              <div className="mt-5 rounded-xl border border-white/20 bg-white/10 p-4 text-xs leading-relaxed text-slate-100">
                <p className="font-bold text-white">Consultation-Led Deployment</p>
                <p className="mt-1">
                  Branding, workflow configuration, hosting/deployment architecture, and commercial terms are discussed
                  and finalised during consultation. Self-service white-label setup is not live.
                </p>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => scrollToSection('demo-form', 'White-label Solution')}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-6 text-sm font-bold text-[#0F2C59] transition-colors hover:bg-slate-100"
                >
                  Enquire About White-label Solutions
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-xs lg:col-span-6">
              <p className="font-display text-sm font-bold text-white">Potential White-Label Scope</p>
              <ul className="mt-4 space-y-2.5">
                {whiteLabelOfferings.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-100">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 5. AI CARE INTELLIGENCE (EXPLICITLY LABELED FUTURE ROADMAP) */}
      <section id="ai-intelligence" className="border-y border-slate-200/80 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
                <Layers className="h-3.5 w-3.5" />
                Planned / Future Intelligence Layer — Not Currently Live
              </div>
              <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[#172B4D] sm:text-3xl">
                Introducing the Future of AI Care Intelligence.
              </h2>
              <p className="mt-1.5 text-base font-semibold text-[#145DA0]">
                Moving from care records to actionable care insights.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5D75]">
                As structured daily care tasks, vitals logs, and handover histories mature inside DreamCare OS, our
                roadmap explores an assistive intelligence layer designed to support—never replace—qualified human
                care teams.
              </p>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection('demo-form', 'DreamCare OS')}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-[#145DA0] bg-white px-5 text-sm font-bold text-[#145DA0] transition-colors hover:bg-[#EDF4FF]"
            >
              Explore the Future of Care Intelligence
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {futureAiCapabilities.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <BrainCircuit className="h-5 w-5 text-[#145DA0]" />
                  <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    Planned Roadmap
                  </span>
                </div>
                <h3 className="mt-3 font-display text-sm font-bold text-[#172B4D]">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#4A5D75]">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Mandatory Clinical Safety & Human Governance Boundary */}
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/80 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
              <div className="space-y-1 text-xs leading-relaxed text-amber-950 sm:text-sm">
                <p className="font-bold">Clinical Safety & Human Oversight Commitment</p>
                <p>
                  Planned AI Care Intelligence features are designed strictly for assistive visibility and operational
                  summarisation. AI must never independently diagnose conditions, prescribe medications, determine
                  medical treatment, or certify clinical competence. Any clinical alerts, trends, or recommendations
                  must always be reviewed and acted upon by qualified healthcare professionals.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. DEMO ENQUIRY FORM */}
      <section id="demo-form" className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <SurfaceCard className="p-6 sm:p-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-[0.12em] text-[#1BA39C] uppercase">Book a Consultation</p>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-[#172B4D] sm:text-3xl">
              Request a DreamCare OS Demo
            </h2>
            <p className="mt-2 text-sm text-[#4A5D75]">
              Tell us about your homecare agency or healthcare organisation. Our team will walk you through live
              capabilities, white-label options, and deployment timelines.
            </p>
          </div>

          {confirmation ? (
            <div className="mt-6 space-y-4">
              <InlineNotice tone="success" title={`Demo Enquiry Recorded — Reference ${confirmation.enquiryRef}`}>
                {confirmation.message}
              </InlineNotice>
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-[#172B4D] hover:bg-slate-50"
              >
                Submit Another Enquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {error && <InlineNotice tone="error">{error}</InlineNotice>}

              {/* Hidden Honeypot Field for automated spam filtering */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="agency-website">Website</label>
                <input
                  id="agency-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="dco-full-name" className="block text-xs font-semibold text-[#172B4D]">
                    Full Name *
                  </label>
                  <input
                    id="dco-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rajesh Kulkarni"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dco-org-name" className="block text-xs font-semibold text-[#172B4D]">
                    Organisation / Agency Name *
                  </label>
                  <input
                    id="dco-org-name"
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g. Arogya Homecare Services"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dco-work-email" className="block text-xs font-semibold text-[#172B4D]">
                    Work Email *
                  </label>
                  <input
                    id="dco-work-email"
                    type="email"
                    required
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                    placeholder="name@youragency.com"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dco-mobile" className="block text-xs font-semibold text-[#172B4D]">
                    Mobile Number (10 digits) *
                  </label>
                  <input
                    id="dco-mobile"
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dco-city" className="block text-xs font-semibold text-[#172B4D]">
                    City *
                  </label>
                  <input
                    id="dco-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Pune, Bengaluru, Mumbai"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dco-org-type" className="block text-xs font-semibold text-[#172B4D]">
                    Organisation Type *
                  </label>
                  <select
                    id="dco-org-type"
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  >
                    {ORG_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="dco-patients" className="block text-xs font-semibold text-[#172B4D]">
                    Approximate Number of Patients Managed *
                  </label>
                  <select
                    id="dco-patients"
                    value={approxPatients}
                    onChange={(e) => setApproxPatients(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  >
                    {SCALE_RANGES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="dco-nurses" className="block text-xs font-semibold text-[#172B4D]">
                    Approximate Number of Nurses / Caregivers *
                  </label>
                  <select
                    id="dco-nurses"
                    value={approxNurses}
                    onChange={(e) => setApproxNurses(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  >
                    {SCALE_RANGES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="dco-interest" className="block text-xs font-semibold text-[#172B4D]">
                    Interested In *
                  </label>
                  <select
                    id="dco-interest"
                    value={interestedIn}
                    onChange={(e) => setInterestedIn(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  >
                    {INTEREST_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="dco-message" className="block text-xs font-semibold text-[#172B4D]">
                    Message / Requirements (Optional)
                  </label>
                  <textarea
                    id="dco-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share your operational priorities, cities covered, white-label branding needs, or timeline..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col items-start justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                <p className="text-xs text-slate-500">
                  Enquiries are stored securely for review by the Maruti Dreamkits partnerships team.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#145DA0] px-7 text-sm font-bold text-white transition-colors hover:bg-[#0F487D] disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? 'Submitting...' : 'Request a Demo'}
                </button>
              </div>
            </form>
          )}
        </SurfaceCard>
      </section>
    </PublicShell>
  );
}
