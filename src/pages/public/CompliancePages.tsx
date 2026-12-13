import { Link } from 'wouter';
import {
  AlertTriangle,
  Building2,
  Clock,
  ExternalLink,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  Scale,
  Server,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { InlineNotice, SurfaceCard } from '@/components/ui-kit';
import { GST_SUPPLIER_PLACEHOLDERS } from '@/lib/gst';

export function ComplianceContactPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#214C38]">
            Contact &amp; Grievance Redressal
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#29332D]">
            Contact Maruti Dreamkits Nurse Portal
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4C5D53]">
            Support, compliance, and DPDP grievance channels for registered nurses and applicants. Families looking for
            homecare services should visit{' '}
            <a
              href="https://marutidreamkits.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#214C38] underline"
            >
              marutidreamkits.com
            </a>
            .
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <SurfaceCard className="p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#214C38]">
              <Building2 className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold text-[#29332D]">Legal Entity &amp; Support Desk</h2>
            </div>
            <div className="space-y-2 text-sm text-[#4C5D53]">
              <p>
                <strong className="text-[#29332D]">Legal Entity Name:</strong>{' '}
                {GST_SUPPLIER_PLACEHOLDERS.legalEntityName}
              </p>
              <p>
                <strong className="text-[#29332D]">Registered Address:</strong>{' '}
                {GST_SUPPLIER_PLACEHOLDERS.registeredAddress}
              </p>
              <p>
                <strong className="text-[#29332D]">GSTIN:</strong>{' '}
                <span className="font-mono text-xs">{GST_SUPPLIER_PLACEHOLDERS.gstin}</span>
              </p>
              <p className="flex items-center gap-2 pt-1">
                <Phone className="h-4 w-4 text-[#214C38]" />
                <span>
                  <strong className="text-[#29332D]">Support Phone:</strong> {GST_SUPPLIER_PLACEHOLDERS.supportPhone}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#214C38]" />
                <span>
                  <strong className="text-[#29332D]">Support Email:</strong> {GST_SUPPLIER_PLACEHOLDERS.supportEmail}
                </span>
              </p>
            </div>
          </SurfaceCard>

          <SurfaceCard className="border-[#C5DEC9] bg-[#E4F1E7]/45 p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#214C38]">
              <UserCheck className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold text-[#29332D]">Grievance Officer (India)</h2>
            </div>
            <div className="space-y-2 text-sm text-[#4C5D53]">
              <p>
                <strong className="text-[#29332D]">Grievance Officer:</strong>{' '}
                {GST_SUPPLIER_PLACEHOLDERS.grievanceOfficerName}
              </p>
              <p>
                <strong className="text-[#29332D]">Email:</strong> {GST_SUPPLIER_PLACEHOLDERS.grievanceOfficerEmail}
              </p>
              <p>
                <strong className="text-[#29332D]">Phone:</strong> {GST_SUPPLIER_PLACEHOLDERS.grievanceOfficerPhone}
              </p>
              <div className="mt-3 rounded-xl border border-[#8EAA91]/60 bg-white p-3.5 text-xs">
                <p className="flex items-center gap-1.5 font-bold text-[#214C38]">
                  <Clock className="h-4 w-4" /> Mandatory Grievance Redressal SLA
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#29332D]">
                  <li>
                    <strong>Acknowledgement:</strong> Within <strong>48 hours</strong> of receipt.
                  </li>
                  <li>
                    <strong>Final Resolution:</strong> Within <strong>1 month (30 days)</strong> from receipt.
                  </li>
                </ul>
              </div>
            </div>
          </SurfaceCard>
        </div>

        <SurfaceCard className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="font-bold text-[#29332D]">Already registered as a Nurse?</p>
            <p className="text-xs text-[#4C5D53]">
              Sign in to submit support tickets, manage consents, or track data requests inside your account.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-full bg-[#214C38] px-5 text-xs font-bold text-white hover:bg-[#193A2B]"
            >
              Nurse Sign In
            </Link>
            <a
              href="https://marutidreamkits.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DCE6DE] bg-white px-4 text-xs font-bold text-[#214C38] hover:bg-[#F8F7F1]"
            >
              Family Homecare <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}

export function CompliancePrivacyPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#214C38]">
            <Lock className="h-3.5 w-3.5" /> DPDP Act 2023 Privacy Policy
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#29332D]">
            Privacy Policy &amp; Itemized Personal Data Notice
          </h1>
          <p className="mt-1 text-xs text-[#4C5D53]">
            Data Fiduciary: {GST_SUPPLIER_PLACEHOLDERS.legalEntityName} · {GST_SUPPLIER_PLACEHOLDERS.registeredAddress}
          </p>
        </div>

        <SurfaceCard className="space-y-5 p-6 text-sm leading-relaxed text-[#4C5D53]">
          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-[#214C38]">
              1. Itemized Personal Data Collected &amp; Specific Purpose (DPDP Notice)
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-[#29332D]">Account &amp; Identity Data:</strong> Full legal name, email address,
                10-digit mobile number, date of birth, residential address, and profile photo — used solely for nurse
                account authentication and identity verification.
              </li>
              <li>
                <strong className="text-[#29332D]">Professional &amp; KYC Documents:</strong> Government Photo ID,
                Address Proof, nursing degrees/diplomas, state council registration, and police verification consent —
                used strictly for credential verification and clinical safety screening by authorised staff.
              </li>
              <li>
                <strong className="text-[#29332D]">Operational &amp; Care Records:</strong> Shift applications, duty
                assignments, vitals readings, and care notes — used exclusively to coordinate confirmed homecare duties
                and maintain clinical safety audit trails.
              </li>
              <li>
                <strong className="text-[#29332D]">Billing &amp; GST Records:</strong> Subscription/badge payment
                references, state/place of supply, and Rule 46 CGST invoices — retained strictly for statutory GST
                compliance.
              </li>
            </ul>
          </section>

          <section className="rounded-xl border border-[#C5DEC9] bg-[#E4F1E7]/50 p-4 space-y-1.5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#214C38]">
              <Server className="h-4 w-4" /> 2. Cloud Data Storage &amp; Mumbai (ap-south-1) Disclosure
            </h2>
            <p className="text-xs leading-relaxed text-[#29332D]">
              All structured nurse profiles, application records, and private KYC files (bucket:{' '}
              <code>nurse-kyc-docs</code>) are stored in <strong>Mumbai, India (AWS region: ap-south-1)</strong> on
              shared Supabase PostgreSQL v2 infrastructure with Row-Level Security (RLS). Uploaded KYC documents are
              never publicly listed and are accessed strictly through authenticated, short-lived{' '}
              <strong>60-second signed URLs</strong>. Private records are excluded from offline browser caching.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-[#214C38]">
              3. Your DPDP Rights &amp; Data Erasure Contact
            </h2>
            <p>
              As a Data Principal under India&apos;s Digital Personal Data Protection Act, 2023, you have the right to
              access your personal data, request correction, withdraw optional consent, nominate an authorised person,
              and request account closure/erasure (subject to statutory healthcare and GST retention laws).
            </p>
            <div className="rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] p-4 text-xs space-y-1">
              <p>
                <strong>Data Erasure &amp; Privacy Contact:</strong> {GST_SUPPLIER_PLACEHOLDERS.privacyEmail}
              </p>
              <p>
                <strong>Grievance Officer:</strong> {GST_SUPPLIER_PLACEHOLDERS.grievanceOfficerName} ·{' '}
                {GST_SUPPLIER_PLACEHOLDERS.grievanceOfficerEmail} (48-hour acknowledgement &amp; 1-month resolution SLA)
              </p>
              <p className="pt-1">
                Logged-in nurses can also manage consents directly in{' '}
                <Link href="/nurse/privacy-settings" className="font-bold text-[#214C38] underline">
                  Privacy &amp; Settings
                </Link>
                .
              </p>
            </div>
          </section>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}

export function ComplianceTermsPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#214C38]">
            <Scale className="h-3.5 w-3.5" /> Terms of Use
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#29332D]">
            Platform Terms, Care Network Disclaimer &amp; Emergency Notice
          </h1>
        </div>

        {/* Prominent 112 Emergency Medical Notice */}
        <InlineNotice tone="error" title="112 Medical Emergency Notice — Not an Emergency Service">
          <strong>Maruti Dreamkits Nurse Portal is NOT an emergency medical or ambulance service.</strong> If a patient
          experiences chest pain, severe breathlessness, unconsciousness, heavy bleeding, or any life-threatening
          emergency, immediately dial <strong>112</strong> (National Emergency Number) or <strong>102 / 108</strong>{' '}
          (Ambulance) and rush to the nearest hospital emergency department.
        </InlineNotice>

        <SurfaceCard className="space-y-5 p-6 text-sm leading-relaxed text-[#4C5D53]">
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#214C38]">1. Care Network Disclaimer</h2>
            <p>
              {GST_SUPPLIER_PLACEHOLDERS.legalEntityName} (&ldquo;Maruti Dreamkits&rdquo;) operates an Admin-managed
              homecare nursing coordination network exclusively for nurses at <code>nurse.marutidreamkits.com</code>.
              Registering an account, completing a profile, purchasing a Nurse Pro Plan, or applying for an optional
              Verified Badge does <strong>not</strong> guarantee employment, shift assignment, or minimum earnings.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#214C38]">
              2. Clinical Scope of Practice &amp; Independent Medical Direction
            </h2>
            <p>
              Nurses must practice strictly within their verified qualifications, valid state nursing council
              registration, and written orders of the patient&apos;s treating physician. Automated platform tools (such
              as document pre-checks or vital sign alerts) are administrative aids only and never diagnose, prescribe,
              or replace qualified medical judgement.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#214C38]">
              3. Truthful Credentials &amp; Patient Confidentiality
            </h2>
            <p>
              Submitting forged identity/nursing documents, bypassing Maruti Dreamkits to solicit families directly, or
              disclosing confidential patient health information is grounds for immediate account suspension and legal
              action.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#214C38]">4. Pricing &amp; Indian GST</h2>
            <p>
              Optional paid services—including the Nurse Pro Plan (₹299/month, SAC 998314) and Verified Badge
              Assessment (₹500, SAC 998519)—are displayed <strong>Inclusive of 18% GST</strong> with Rule 46 CGST Tax
              Invoices issued in the portal. See our{' '}
              <Link href="/refund-policy" className="font-bold text-[#214C38] underline">
                Refund &amp; Cancellation Policy
              </Link>
              .
            </p>
          </section>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}

export function RefundPolicyPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#214C38]">
            <RefreshCw className="h-3.5 w-3.5" /> Cancellation &amp; Refund Policy
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#29332D]">
            Refund, Activation &amp; Shift Cancellation Policy
          </h1>
        </div>

        <SurfaceCard className="space-y-5 p-6 text-sm leading-relaxed text-[#4C5D53]">
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#214C38]">
              1. Instant Digital Activation (Nurse Pro Plan — ₹299/month incl. 18% GST)
            </h2>
            <p>
              Nurse registration and the Nurse Free tier (1 monthly application in IST) cost ₹0. The optional{' '}
              <strong>Nurse Pro Plan (₹299/month, Inclusive of 18% GST · SAC 998314)</strong> provides{' '}
              <strong>instant digital activation</strong> of expanded monthly application quotas and priority alerts
              immediately upon payment confirmation. Because digital quota access is delivered instantaneously,
              activated monthly subscription periods are non-refundable once used; you may cancel auto-renewal before
              the next billing cycle. Duplicate or failed-activation charges are refunded in full.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#214C38]">
              2. Verified Badge Assessment Fee (₹500 incl. 18% GST · SAC 998519)
            </h2>
            <p>
              The optional ₹500 fee covers administrative document verification and scheduling of an in-person clinical
              competency assessment. Paying the fee does not guarantee badge issuance if clinical evaluation criteria
              are not met. Cancellation requested at least <strong>24 hours before</strong> a scheduled assessment slot
              is eligible for a free reschedule or refund review; no-shows or completed assessments are non-refundable.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#214C38]">3. Shift Cancellation Rules</h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-[#29332D]">Nurse-Initiated Shift Withdrawal:</strong> Nurses must notify the
                Maruti Dreamkits coordinator at least <strong>12 hours prior</strong> to shift start (or immediately in
                a documented personal emergency) so patient continuity of care can be arranged without disruption.
              </li>
              <li>
                <strong className="text-[#29332D]">Unannounced No-Shows:</strong> Repeated late cancellations or
                no-shows without notice may result in temporary restriction from new care opportunities.
              </li>
              <li>
                <strong className="text-[#29332D]">Family / Coordinator Shift Cancellation:</strong> If a confirmed
                assignment is cancelled before activation, our operations desk coordinates alternative matched duties
                and settles any pro-rata completed duty days per the confirmed offer sheet.
              </li>
            </ul>
          </section>

          <section className="rounded-xl border border-[#C5DEC9] bg-[#E4F1E7]/50 p-4 space-y-1.5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#214C38]">
              <ShieldCheck className="h-4 w-4" /> 4. Razorpay Refund Processing Window (5–7 Working Days)
            </h2>
            <p className="text-xs leading-relaxed text-[#29332D]">
              All approved refunds are initiated back to the original payment method (UPI, debit/credit card, or net
              banking) via <strong>Razorpay</strong> and typically reflect in your account within{' '}
              <strong>5–7 working days</strong> (excluding bank/public holidays). To request a refund review, email{' '}
              <strong>{GST_SUPPLIER_PLACEHOLDERS.supportEmail}</strong> with your Invoice Number and transaction
              reference, or contact our{' '}
              <Link href="/contact" className="font-bold text-[#214C38] underline">
                Grievance Officer
              </Link>
              .
            </p>
          </section>

          <div className="flex items-center gap-2 text-xs text-[#5A6C62] pt-2 border-t border-[#EDF2EE]">
            <AlertTriangle className="h-4 w-4 text-[#214C38]" />
            <span>
              All refunds are governed by applicable Indian consumer &amp; GST credit-note regulations under{' '}
              {GST_SUPPLIER_PLACEHOLDERS.legalEntityName}.
            </span>
          </div>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}
