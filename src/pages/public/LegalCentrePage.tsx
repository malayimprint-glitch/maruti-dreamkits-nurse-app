import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck,
  FileText,
  Lock,
  RefreshCw,
  Scale,
  Shield,
  Trash2,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { InlineNotice, SurfaceCard } from '@/components/ui-kit';
import { apiRequest } from '@/lib/api';

type LegalTabKey =
  | 'privacy'
  | 'notice'
  | 'terms'
  | 'consent'
  | 'retention'
  | 'grievance'
  | 'refunds';

const TABS: { key: LegalTabKey; code: string; label: string; icon: any }[] = [
  { key: 'privacy', code: 'A', label: 'Privacy Policy', icon: Shield },
  { key: 'notice', code: 'B', label: 'Personal Data Notice', icon: FileText },
  { key: 'terms', code: 'C', label: 'Terms of Use', icon: Scale },
  { key: 'consent', code: 'D', label: 'Consent & Authorisation', icon: CheckCircle2 },
  { key: 'retention', code: 'E', label: 'Data Retention & Deletion', icon: Trash2 },
  { key: 'grievance', code: 'F', label: 'Grievance Redressal', icon: AlertTriangle },
  { key: 'refunds', code: 'G', label: 'Cancellation & Refunds', icon: RefreshCw },
];

export function LegalCentrePage({ initialTab = 'privacy' }: { initialTab?: LegalTabKey }) {
  const [activeTab, setActiveTab] = useState<LegalTabKey>(initialTab);
  const [meta, setMeta] = useState<{
    draftNotice: string;
    policyVersions: Record<string, string>;
    legalConfig: Record<string, string>;
  } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const hash = window.location.hash.replace('#', '');
    if (hash && TABS.some((t) => t.key === hash)) {
      setActiveTab(hash as LegalTabKey);
    }
    apiRequest('/api/legal/config')
      .then((res) => setMeta(res))
      .catch(() => {});
  }, []);

  const cfg = meta?.legalConfig || {
    legal_entity_name: '[LEGAL ENTITY NAME — PENDING BUSINESS APPROVAL]',
    registered_address: '[REGISTERED OFFICE ADDRESS — PENDING BUSINESS APPROVAL]',
    privacy_contact_email: '[PRIVACY CONTACT EMAIL — PENDING BUSINESS APPROVAL]',
    grievance_officer_name: '[GRIEVANCE OFFICER NAME — PENDING APPOINTMENT]',
    grievance_officer_contact: '[GRIEVANCE OFFICER EMAIL / PHONE — PENDING BUSINESS APPROVAL]',
    grievance_response_timeline: '[RESPONSE & RESOLUTION TIMELINE — PENDING LEGAL & BUSINESS APPROVAL]',
    retention_period_summary: '[SPECIFIC RETENTION PERIODS — PENDING LEGAL REVIEW UNDER APPLICABLE INDIAN LAW]',
    refund_terms_summary: '[CANCELLATION & REFUND ELIGIBILITY TERMS — PENDING BUSINESS APPROVAL]',
    legal_effective_date: 'Draft v1.0 — Pending Qualified Legal Review',
  };

  const versions = meta?.policyVersions || {
    privacy_policy: '1.0-draft',
    personal_data_notice: '1.0-draft',
    terms_of_use: '1.0-draft',
    consent_authorisation: '1.0-draft',
    data_retention: '1.0-draft',
    grievance_redressal: '1.0-draft',
    cancellation_refund: '1.0-draft',
  };

  return (
    <PublicShell>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#214C38]">
              Maruti Dreamkits • Privacy & Legal Centre
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-[#29332D] sm:text-3xl">
              Policies, Personal Data Notice & Legal Disclosures
            </h1>
            <p className="mt-1 text-sm text-[#29332D]/75">
              Status: <span className="font-semibold text-[#214C38]">{cfg.legal_effective_date}</span>
            </p>
          </div>
          <Link
            href="/nurse/privacy-settings"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#8EAA91]/60 bg-[#E4F1E7] px-4 text-xs font-bold text-[#214C38] hover:bg-[#d5ead9]"
          >
            <Lock className="h-3.5 w-3.5" />
            Manage My Consents & Requests
          </Link>
        </div>

        {/* Mandatory Draft Review Banner */}
        <div className="mb-6">
          <InlineNotice tone="warning" title="Draft Business Legal Documents — Legal Review Required">
            {meta?.draftNotice ||
              'These documents are structured business drafts prepared for review by a qualified legal professional under applicable Indian laws (including the Digital Personal Data Protection framework). Bracketed fields indicate business or legal details awaiting formal approval before public commercial launch.'}
          </InlineNotice>
        </div>

        {/* Document Selector Pills (Compact & Scrollable on Mobile) */}
        <div className="mb-6 flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#214C38] bg-[#214C38] text-white'
                    : 'border-[#8EAA91]/40 bg-white text-[#29332D] hover:bg-[#E4F1E7]/70'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>
                  {tab.code}. {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Document Content Card */}
        <SurfaceCard className="p-6 sm:p-8 border-[#8EAA91]/35">
          {activeTab === 'privacy' && (
            <article className="space-y-5 text-sm leading-relaxed text-[#29332D]/90">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4F1E7] pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#214C38]">A. Privacy Policy (Draft)</h2>
                  <p className="text-xs text-[#29332D]/65">Version: {versions.privacy_policy} • Entity: {cfg.legal_entity_name}</p>
                </div>
                <span className="rounded-lg bg-[#E4F1E7] px-2.5 py-1 text-[11px] font-bold text-[#214C38]">
                  Indian DPDP Framework Alignment
                </span>
              </div>

              <section className="space-y-2">
                <h3 className="font-bold text-[#214C38]">1. Data Fiduciary & Scope</h3>
                <p>
                  This Privacy Policy describes how <strong>{cfg.legal_entity_name}</strong> (&ldquo;Maruti Dreamkits&rdquo;), operating the Nurse Portal at{' '}
                  <code>nurse.marutidreamkits.com</code> (Registered Office: <strong>{cfg.registered_address}</strong>), collects, uses, stores, protects, and deletes personal data of registered nurses, applicants, clinical reviewers, administrators, family care enquirers, and agency representatives.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-[#214C38]">2. Categories of Personal Data Collected</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Identity & Contact Data:</strong> Full legal name, email address, 10-digit mobile number, date of birth, residential addresses, emergency contact details, and profile photograph.</li>
                  <li><strong>Professional & Verification Data:</strong> Nursing qualifications (ANM/GNM/B.Sc.), institution, nursing council registration number and expiry, work history, clinical skill declarations, references, uploaded identity/qualification documents, safety screening answers, police verification consent/status, and optional Verified Badge assessment records.</li>
                  <li><strong>Operational & Care Workspace Data:</strong> Care opportunity applications, duty offers, confirmed assignments, authorised care task logs, vital sign entries, shift handovers, incident escalations, and Admin communications.</li>
                  <li><strong>Technical & Audit Data:</strong> Session metadata, hashed IP addresses for abuse prevention, consent version timestamps, and security audit logs.</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-[#214C38]">3. Lawful Purpose & Strict Boundaries</h3>
                <p>
                  Personal data is processed strictly for nurse onboarding, credential & background verification, eligibility-gated care opportunity matching, Admin-managed assignment coordination, patient-safety auditing, and legal compliance. Maruti Dreamkits does <strong>not</strong> sell personal data or expose family phone numbers/exact home addresses on the public marketplace.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-[#214C38]">4. AI-Assisted Processing Disclosure</h3>
                <p>
                  Where enabled, automated OCR or screening tools act strictly as advisory aids to flag readability or missing metadata for human Maruti Dreamkits reviewers. Final approval, rejection, or clinical competency decisions are made exclusively by authorised human reviewers.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-[#214C38]">5. Security Safeguards & Storage</h3>
                <p>
                  Uploaded documents are stored in private server directories outside public web roots and accessed only via authenticated requests or short-lived single-use download tokens. Passwords are salted and hashed; session tokens are stored in memory on the client and hashed on the server. Private documents and patient records are excluded from offline PWA caching.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-[#214C38]">6. Your Data Principal Rights & Contact</h3>
                <p>
                  Subject to applicable Indian law, you may request access to your personal data, request correction of inaccurate records, withdraw optional consents, request account closure/deletion (subject to legal/clinical audit retention obligations), or lodge a grievance via your logged-in{' '}
                  <Link href="/nurse/privacy-settings" className="font-bold text-[#214C38] underline">Privacy & Settings</Link> page or by contacting <strong>{cfg.privacy_contact_email}</strong>.
                </p>
              </section>
            </article>
          )}

          {activeTab === 'notice' && (
            <article className="space-y-5 text-sm leading-relaxed text-[#29332D]/90">
              <div className="border-b border-[#E4F1E7] pb-4">
                <h2 className="font-display text-xl font-bold text-[#214C38]">B. Personal Data Notice (Draft)</h2>
                <p className="text-xs text-[#29332D]/65">Version: {versions.personal_data_notice} • Plain-Language Notice Presented Prior to Registration</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#8EAA91]/40 bg-[#F8F7F1] p-4">
                  <h3 className="font-bold text-[#214C38]">What Data We Collect</h3>
                  <p className="mt-1 text-xs">Name, mobile number, email, address, photo, nursing qualifications, council registration, uploaded identity/qualification documents, screening responses, and assignment care logs.</p>
                </div>
                <div className="rounded-xl border border-[#8EAA91]/40 bg-[#F8F7F1] p-4">
                  <h3 className="font-bold text-[#214C38]">Why We Collect It</h3>
                  <p className="mt-1 text-xs">To create your nurse account, verify credentials and safety readiness, match you to eligible Admin-managed homecare opportunities, and support confirmed patient care assignments.</p>
                </div>
                <div className="rounded-xl border border-[#8EAA91]/40 bg-[#F8F7F1] p-4">
                  <h3 className="font-bold text-[#214C38]">Who Sees Your Data</h3>
                  <p className="mt-1 text-xs">Authorised Maruti Dreamkits Admin and Clinical Reviewers. Families receive only approved professional summaries during Admin-managed matching — never your raw identity documents.</p>
                </div>
                <div className="rounded-xl border border-[#8EAA91]/40 bg-[#F8F7F1] p-4">
                  <h3 className="font-bold text-[#214C38]">How to Exercise Your Rights</h3>
                  <p className="mt-1 text-xs">Manage optional consents or submit access, correction, deletion, or grievance requests anytime in <strong>Privacy & Settings</strong> or write to <strong>{cfg.privacy_contact_email}</strong>.</p>
                </div>
              </div>
            </article>
          )}

          {activeTab === 'terms' && (
            <article className="space-y-5 text-sm leading-relaxed text-[#29332D]/90">
              <div className="border-b border-[#E4F1E7] pb-4">
                <h2 className="font-display text-xl font-bold text-[#214C38]">C. Terms of Use (Draft)</h2>
                <p className="text-xs text-[#29332D]/65">Version: {versions.terms_of_use} • Platform Operator: {cfg.legal_entity_name}</p>
              </div>
              <ol className="list-decimal pl-5 space-y-3">
                <li><strong>Admin-Managed Marketplace Role:</strong> Maruti Dreamkits operates a structured, Admin-managed home healthcare portal. Creating an account, completing a profile, holding a subscription plan, or submitting an application does <strong>not</strong> guarantee a job or confirmed assignment.</li>
                <li><strong>Truthful Credentials & Scope of Practice:</strong> Nurses must submit authentic documents and accurate clinical experience. Profile completion is not clinical competency verification. High-risk clinical duties require authorised competency review and registration checks.</li>
                <li><strong>No Direct Family Solicitation:</strong> Nurses must not bypass Maruti Dreamkits to solicit families listed through the marketplace or share personal contact numbers in the Nurse Community.</li>
                <li><strong>Patient Confidentiality:</strong> Authorised patient care details, vitals, and shift notes inside My Duties / Care Workspace are strictly confidential and accessible only to the assigned nurse during active assignment periods.</li>
                <li><strong>Account Suspension:</strong> Maruti Dreamkits reserves the right to suspend or reject accounts for falsified documents, unsafe conduct, confidentiality breaches, or policy violations, with documented audit reasons.</li>
                <li><strong>Governing Law & Jurisdiction:</strong> Governed by the laws of India, subject to formal jurisdiction clauses approved by legal counsel (<code>[JURISDICTION — PENDING LEGAL APPROVAL]</code>).</li>
              </ol>
            </article>
          )}

          {activeTab === 'consent' && (
            <article className="space-y-5 text-sm leading-relaxed text-[#29332D]/90">
              <div className="border-b border-[#E4F1E7] pb-4">
                <h2 className="font-display text-xl font-bold text-[#214C38]">D. Consent and Authorisation (Draft)</h2>
                <p className="text-xs text-[#29332D]/65">Version: {versions.consent_authorisation} • Granular, Unbundled Consent Model</p>
              </div>
              <p>
                Maruti Dreamkits collects consent separately by purpose and records every grant, renewal, and withdrawal in an append-only audit trail with policy version and timestamp:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong>Account Registration & Terms Consent (Mandatory):</strong> Required to establish your portal account.</li>
                <li><strong>Personal Data Processing & Document Review Consent (Mandatory):</strong> Required for Maruti Dreamkits staff to review your profile and uploaded verification files.</li>
                <li><strong>Police / Background Verification Consent (Separate Explicit Consent):</strong> Captured independently on the Police Verification step before background checks begin.</li>
                <li><strong>Authorised Patient Care Confidentiality Undertaking:</strong> Applies strictly when accessing confirmed assignment care workspaces.</li>
                <li><strong>Optional Communications Consent (Strictly Optional):</strong> Never bundled with mandatory registration consent and withdrawable anytime from Privacy & Settings.</li>
              </ul>
            </article>
          )}

          {activeTab === 'retention' && (
            <article className="space-y-5 text-sm leading-relaxed text-[#29332D]/90">
              <div className="border-b border-[#E4F1E7] pb-4">
                <h2 className="font-display text-xl font-bold text-[#214C38]">E. Data Retention and Deletion Policy (Draft)</h2>
                <p className="text-xs text-[#29332D]/65">Version: {versions.data_retention}</p>
              </div>
              <p>
                Personal data is retained only for as long as necessary to fulfil the purpose for which it was collected, maintain healthcare safety/clinical audit trails, or comply with statutory requirements under Indian law.
              </p>
              <div className="rounded-xl border border-[#8EAA91]/40 bg-[#F8F7F1] p-4 space-y-2 text-xs">
                <p><strong>Configured Retention Schedule:</strong> {cfg.retention_period_summary}</p>
                <p><strong>Account Closure & Deletion Requests:</strong> Nurses may submit an Account Closure / Deletion Request from Privacy & Settings. Upon verification, active profile access is deactivated and non-statutory personal files are scheduled for erasure, while clinical assignment logs, consent proof, and compliance audit entries may be retained as required by applicable law.</p>
                <p><strong>Session & Download Tokens:</strong> Expired session records and 60-second document download tokens are automatically purged.</p>
              </div>
            </article>
          )}

          {activeTab === 'grievance' && (
            <article className="space-y-5 text-sm leading-relaxed text-[#29332D]/90">
              <div className="border-b border-[#E4F1E7] pb-4">
                <h2 className="font-display text-xl font-bold text-[#214C38]">F. Grievance Redressal Policy (Draft)</h2>
                <p className="text-xs text-[#29332D]/65">Version: {versions.grievance_redressal}</p>
              </div>
              <p>
                Users with questions, privacy concerns, data correction requests, or complaints regarding personal data processing may submit a tracked grievance through the portal or directly to our designated Grievance Officer.
              </p>
              <div className="rounded-xl border border-[#8EAA91]/40 bg-[#F8F7F1] p-4 space-y-2 text-xs">
                <p><strong>Grievance Officer Name:</strong> {cfg.grievance_officer_name}</p>
                <p><strong>Grievance Contact:</strong> {cfg.grievance_officer_contact}</p>
                <p><strong>Registered Address:</strong> {cfg.registered_address}</p>
                <p><strong>Acknowledgement & Resolution Timeline:</strong> {cfg.grievance_response_timeline}</p>
              </div>
              <p className="text-xs text-[#29332D]/75">
                Registered nurses can log and track grievance reference numbers (e.g., <code>PRV-XXXXXX</code>) directly inside{' '}
                <Link href="/nurse/privacy-settings" className="font-bold text-[#214C38] underline">Privacy & Settings</Link>.
              </p>
            </article>
          )}

          {activeTab === 'refunds' && (
            <article className="space-y-5 text-sm leading-relaxed text-[#29332D]/90">
              <div className="border-b border-[#E4F1E7] pb-4">
                <h2 className="font-display text-xl font-bold text-[#214C38]">G. Cancellation and Refund Policy (Draft)</h2>
                <p className="text-xs text-[#29332D]/65">Version: {versions.cancellation_refund}</p>
              </div>
              <InlineNotice tone="info" title="Commercial Terms Pending Formal Business Approval">
                {cfg.refund_terms_summary}
              </InlineNotice>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong>Nurse Registration & Free Portal:</strong> Account creation, profile management, and Nurse Free monthly entitlement carry ₹0 registration fee.</li>
                <li><strong>Optional Verified Badge Assessment Fee:</strong> Any fee paid for the optional Verified Badge covers verification administration and practical clinical assessment scheduling. Paying the fee does not automatically guarantee Verified Badge issuance if assessment criteria are not met.</li>
                <li><strong>Future Subscription Plans (e.g., Nurse Pro):</strong> Subscription plans are currently Admin-configurable with no online payment gateway active on this portal. Commercial cancellation, pro-rata, and refund rules will be published here once approved by management and legal counsel prior to enabling online billing.</li>
                <li><strong>Disputes & Billing Support:</strong> Submit fee/receipt enquiries via Help & Support or Grievance Redressal with your transaction reference number.</li>
              </ul>
            </article>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4F1E7] pt-4 text-xs text-[#29332D]/70">
            <span className="inline-flex items-center gap-1.5">
              <FileCheck className="h-4 w-4 text-[#214C38]" />
              Drafts subject to formal sign-off by qualified Indian legal counsel.
            </span>
            <Link href="/contact" className="font-bold text-[#214C38] hover:underline">
              Need help? Contact Support
            </Link>
          </div>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}
