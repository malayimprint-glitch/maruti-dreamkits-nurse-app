import { Link } from 'wouter';
import {
  ArrowRight,
  Building2,
  ExternalLink,
  HeartPulse,
  HelpCircle,
  Lock,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { SurfaceCard } from '@/components/ui-kit';

export function AboutUsPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div>
          <p className="text-xs font-bold tracking-[0.12em] text-[#1BA39C] uppercase">About Maruti Dreamkits</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#172B4D] sm:text-4xl">
            One Connected Home Healthcare Ecosystem
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#4A5D75]">
            Maruti Dreamkits bridges trusted nursing professionals, families seeking reliable care at home, and
            homecare agencies looking to modernise operations through DreamCare OS.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <SurfaceCard className="p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF4FF] text-[#145DA0]">
              <Stethoscope className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-base font-bold text-[#172B4D]">For Nurses & Caregivers</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5D75]">
              Free registration, transparent verification, guided family interviews, and structured daily care workspaces
              for short-term and long-term home assignments.
            </p>
            <Link href="/register" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#145DA0] hover:underline">
              Join as a Nurse <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </SurfaceCard>

          <SurfaceCard className="p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F7F5] text-[#0F766E]">
              <HeartPulse className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-base font-bold text-[#172B4D]">For Families & Patients</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5D75]">
              Confidential Admin-managed homecare coordination matching patient requirements with vetted nursing
              professionals across India.
            </p>
            <Link href="/homecare-services" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#145DA0] hover:underline">
              Explore Homecare Services <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </SurfaceCard>

          <SurfaceCard className="p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF1FF] text-[#145DA0]">
              <Building2 className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-base font-bold text-[#172B4D]">For Homecare Agencies</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5D75]">
              DreamCare OS brings structured nurse onboarding, daily care tracking, vitals logging, and white-label
              platform consultations to healthcare providers.
            </p>
            <Link href="/dreamcare-os" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#145DA0] hover:underline">
              Explore DreamCare OS <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </SurfaceCard>
        </div>

        <SurfaceCard className="p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1BA39C]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#172B4D]">Governance & Patient Safety First</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4A5D75]">
                Every high-acuity care requirement is reviewed with human clinical oversight. Patient and family
                identities remain masked during candidate discovery, and final assignment confirmations are coordinated
                through the Maruti Dreamkits Admin desk.
              </p>
            </div>
          </div>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}

export function ContactHelpPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div>
          <p className="text-xs font-bold tracking-[0.12em] text-[#1BA39C] uppercase">Contact & Help</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#172B4D] sm:text-4xl">
            How Can We Help You?
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4A5D75]">
            Choose the pathway that matches your enquiry so it reaches the right Maruti Dreamkits desk immediately.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <SurfaceCard className="flex flex-col justify-between p-5">
            <div>
              <HelpCircle className="h-5 w-5 text-[#145DA0]" />
              <h2 className="mt-3 font-display text-base font-bold text-[#172B4D]">Nurses & Applicants</h2>
              <p className="mt-1.5 text-sm text-[#4A5D75]">
                Need help with registration, mandatory documents, verification status, or an active assignment? Sign in to
                message the Admin Help Desk directly.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href="/login"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#145DA0] px-4 text-xs font-bold text-white hover:bg-[#0F487D]"
              >
                Nurse Login <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/documents-required"
                className="inline-flex h-10 items-center rounded-xl border border-slate-300 px-3.5 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
              >
                Documents Guide
              </Link>
            </div>
          </SurfaceCard>

          <SurfaceCard className="flex flex-col justify-between p-5">
            <div>
              <HeartPulse className="h-5 w-5 text-[#1BA39C]" />
              <h2 className="mt-3 font-display text-base font-bold text-[#172B4D]">Families & Patients</h2>
              <p className="mt-1.5 text-sm text-[#4A5D75]">
                Looking for home nursing, elderly care, post-surgery recovery, or specialised care? Submit a
                confidential care enquiry for Admin coordination.
              </p>
            </div>
            <div className="mt-5">
              <Link
                href="/homecare-services#care-enquiry"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#145DA0] px-4 text-xs font-bold text-white hover:bg-[#0F487D]"
              >
                Submit Care Enquiry <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </SurfaceCard>

          <SurfaceCard className="flex flex-col justify-between p-5">
            <div>
              <Building2 className="h-5 w-5 text-[#145DA0]" />
              <h2 className="mt-3 font-display text-base font-bold text-[#172B4D]">Agencies & Providers</h2>
              <p className="mt-1.5 text-sm text-[#4A5D75]">
                Interested in DreamCare OS, white-label deployment, or agency partnerships? Request a tailored product
                walkthrough.
              </p>
            </div>
            <div className="mt-5">
              <Link
                href="/dreamcare-os#demo-form"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#145DA0] px-4 text-xs font-bold text-white hover:bg-[#0F487D]"
              >
                Request a Demo <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </SurfaceCard>
        </div>

        <SurfaceCard className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-sm font-bold text-[#172B4D]">Main Maruti Dreamkits Website</p>
            <p className="mt-0.5 text-xs text-[#4A5D75]">
              Explore consumer homecare offerings and additional services at marutidreamkits.com.
            </p>
          </div>
          <a
            href="https://marutidreamkits.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-[#172B4D] hover:bg-slate-50"
          >
            Visit marutidreamkits.com
            <ExternalLink className="h-3.5 w-3.5 text-[#145DA0]" />
          </a>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}

export function PrivacyPolicyPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] text-[#1BA39C] uppercase">
            <Lock className="h-3.5 w-3.5" /> Privacy Policy
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-[#172B4D]">Privacy & Confidentiality</h1>
        </div>
        <SurfaceCard className="space-y-4 p-6 text-sm leading-relaxed text-[#4A5D75]">
          <div>
            <h2 className="font-display text-base font-bold text-[#172B4D]">1. Family & Patient Confidentiality</h2>
            <p className="mt-1">
              Information submitted via the Homecare Services enquiry form—including contact numbers, localities, and
              patient care requirements—is stored confidentially and restricted strictly to authorised Maruti Dreamkits
              Admin coordinators. It is never published publicly or shared directly with nurses without authorisation.
            </p>
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#172B4D]">2. Nurse Verification & Documents</h2>
            <p className="mt-1">
              Documents uploaded by nurses (Photo ID, Address Proof, Nursing Qualifications, and optional Police
              Clearance) are accessed solely for verification, compliance review, and eligibility assessment via
              authenticated role-based access.
            </p>
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#172B4D]">3. Agency Demo Enquiries</h2>
            <p className="mt-1">
              Business contact details submitted through DreamCare OS demo enquiries are used strictly to coordinate
              product walkthroughs, white-label consultations, and partnership discussions.
            </p>
          </div>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}

export function TermsOfUsePage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-bold tracking-[0.12em] text-[#1BA39C] uppercase">Terms of Use</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-[#172B4D]">Platform Terms & Guidelines</h1>
        </div>
        <SurfaceCard className="space-y-4 p-6 text-sm leading-relaxed text-[#4A5D75]">
          <div>
            <h2 className="font-display text-base font-bold text-[#172B4D]">1. Admin-Managed Coordination</h2>
            <p className="mt-1">
              Maruti Dreamkits operates an Admin-managed homecare marketplace. Submitting a nurse application or family
              care enquiry does not automatically confirm a duty or booking; assignments are confirmed only after
              eligibility review and mutual agreement.
            </p>
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#172B4D]">2. Clinical Scope & Responsibility</h2>
            <p className="mt-1">
              Nurses must practise strictly within their verified qualifications and authorised care plans. Platform
              tools—including future planned intelligence features—never diagnose, prescribe, or replace qualified
              medical judgement.
            </p>
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#172B4D]">3. Commercial & White-Label Terms</h2>
            <p className="mt-1">
              DreamCare OS agency deployments and white-label platform configurations are governed by separate written
              commercial agreements finalised during consultation.
            </p>
          </div>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}
