import { Link } from 'wouter';
import {
  ArrowRight,
  ExternalLink,
  HeartPulse,
  HelpCircle,
  Lock,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { SurfaceCard } from '@/components/ui-kit';
import { useLanguage } from '@/context/language-context';

export function AboutUsPage() {
  const { tr } = useLanguage();

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-[#C96B4B]">
            {tr('About Maruti Dreamkits Nurse Portal', 'मारुति ड्रीमकिट्स नर्स पोर्टल के बारे में')}
          </p>
          <h1 className="mt-2 font-editorial text-3xl font-semibold text-[#232B26] sm:text-4xl [text-wrap:balance]">
            {tr('A dedicated platform built exclusively for Indian Nurses', 'भारतीय नर्सों के लिए समर्पित होम-नर्सिंग पोर्टल')}
          </h1>
          <p className="mt-3 text-[16px] leading-[1.65] text-[#4C5A52]">
            {tr(
              'This portal is built exclusively for nurses and caregivers joining Maruti Dreamkits for verified, respectful home-care assignments. Families looking for homecare services can book directly on our main website at marutidreamkits.com.',
              'यह पोर्टल केवल मारुति ड्रीमकिट्स से जुड़ने वाली नर्सों और केयरगिवर्स के लिए है। होमकेयर सेवाओं के लिए परिवार हमारी मुख्य वेबसाइट marutidreamkits.com पर जा सकते हैं।'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <SurfaceCard className="rounded-[24px] border-[#E6E0D6] p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E4F1E7] text-[#214C38]">
              <Stethoscope className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-editorial text-xl font-semibold text-[#232B26]">
              {tr('For Nurses & Caregivers', 'नर्सों और केयरगिवर्स के लिए')}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4C5A52]">
              {tr(
                'Free registration, simple document verification, guided family interviews before accepting any duty, and an easy daily care workspace for short-term and long-term home assignments.',
                'निःशुल्क पंजीकरण, आसान दस्तावेज़ सत्यापन, ड्यूटी से पहले परिवार इंटरव्यू और दैनिक देखभाल के लिए सरल वर्कस्पेस।'
              )}
            </p>
            <Link
              href="/register"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#214C38] underline-offset-4 hover:underline"
            >
              {tr('Join as a Nurse', 'नर्स के रूप में जुड़ें')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </SurfaceCard>

          <SurfaceCard className="rounded-[24px] border-[#E6E0D6] p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F5EBE2] text-[#9A4D33]">
              <HeartPulse className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-editorial text-xl font-semibold text-[#232B26]">
              {tr('Need Homecare for Your Family?', 'परिवार के लिए होमकेयर चाहिए?')}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4C5A52]">
              {tr(
                'This portal is exclusively for Nurses. For elderly care, post-surgery recovery, or hiring a verified nurse at home, please visit our main homecare website.',
                'यह पोर्टल केवल नर्सों के लिए है। बुजुर्ग देखभाल, पोस्ट-सर्जरी रिकवरी या घर के लिए सत्यापित नर्स बुक करने हेतु कृपया हमारी मुख्य वेबसाइट पर जाएं।'
              )}
            </p>
            <a
              href="https://marutidreamkits.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#214C38] underline-offset-4 hover:underline"
            >
              {tr('Go to marutidreamkits.com', 'marutidreamkits.com पर जाएं')}
              <ExternalLink className="h-4 w-4" />
            </a>
          </SurfaceCard>
        </div>

        <SurfaceCard className="rounded-[24px] border-[#E6E0D6] bg-[#F4EFE6] p-6 sm:p-7">
          <div className="flex items-start gap-3.5">
            <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#214C38]" />
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#232B26]">
                {tr('Safety, Privacy & Human Oversight First', 'सुरक्षा, गोपनीयता और मानवीय समीक्षा सर्वोपरि')}
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-[#4C5A52]">
                {tr(
                  'Every high-acuity care requirement is reviewed with human clinical oversight. Family and nurse personal identities remain protected during discovery, and final assignments are confirmed only after mutual agreement.',
                  'हर विशेष देखभाल अनुरोध की मानवीय क्लिनिकल समीक्षा होती है। परिवार और नर्स की निजी जानकारी सुरक्षित रहती है और आपसी सहमति के बाद ही ड्यूटी कन्फर्म होती है।'
                )}
              </p>
            </div>
          </div>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}

export function ContactHelpPage() {
  const { tr } = useLanguage();

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#C96B4B]">
            {tr('Contact & Help', 'संपर्क और सहायता')}
          </p>
          <h1 className="mt-2 font-editorial text-3xl font-semibold text-[#232B26] sm:text-4xl [text-wrap:balance]">
            {tr('How can we help you today?', 'आज हम आपकी कैसे मदद कर सकते हैं?')}
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4C5A52]">
            {tr(
              'Choose the desk below so your message reaches the right Maruti Dreamkits coordinator right away.',
              'नीचे सही विकल्प चुनें ताकि आपका संदेश सीधे संबंधित मारुति ड्रीमकिट्स टीम तक पहुंचे।'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <SurfaceCard className="flex flex-col justify-between rounded-[24px] border-[#E6E0D6] p-6">
            <div>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E4F1E7] text-[#214C38]">
                <HelpCircle className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-editorial text-xl font-semibold text-[#232B26]">
                {tr('Nurses & Applicants', 'नर्सें और आवेदक')}
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-[#4C5A52]">
                {tr(
                  'Need help with registration, mandatory documents, verification status, or an active assignment? Sign in to message the Admin Help Desk directly.',
                  'पंजीकरण, दस्तावेज़, सत्यापन स्टेटस या सक्रिय ड्यूटी में सहायता चाहिए? लॉगिन करके सीधे एडमिन हेल्प डेस्क को संदेश भेजें।'
                )}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/login"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#214C38] px-5 text-sm font-bold text-white hover:bg-[#193A2B]"
              >
                {tr('Nurse Sign In', 'नर्स लॉगिन')}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/documents-required"
                className="inline-flex h-11 items-center rounded-full border border-[#D8D0C3] bg-white px-5 text-sm font-semibold text-[#232B26] hover:bg-[#F4EFE6]"
              >
                {tr('Documents Checklist', 'दस्तावेज़ सूची')}
              </Link>
            </div>
          </SurfaceCard>

          <SurfaceCard className="flex flex-col justify-between rounded-[24px] border-[#E6E0D6] p-6">
            <div>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F5EBE2] text-[#9A4D33]">
                <HeartPulse className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-editorial text-xl font-semibold text-[#232B26]">
                {tr('Looking for Homecare Services?', 'परिवार के लिए होमकेयर चाहिए?')}
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-[#4C5A52]">
                {tr(
                  'This platform is exclusively for Nurses. If you are looking for home nursing, elderly care, or post-surgery recovery support for your family, please visit marutidreamkits.com.',
                  'यह पोर्टल केवल नर्सों के लिए है। यदि आपको अपने परिवार के लिए होम नर्सिंग, बुजुर्ग देखभाल या पोस्ट-सर्जरी सहायता चाहिए, तो कृपया marutidreamkits.com पर जाएं।'
                )}
              </p>
            </div>
            <div className="mt-6">
              <a
                href="https://marutidreamkits.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#214C38] px-5 text-sm font-bold text-white hover:bg-[#193A2B]"
              >
                {tr('Go to marutidreamkits.com', 'marutidreamkits.com पर जाएं')}
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </SurfaceCard>
        </div>

        <SurfaceCard className="flex flex-col items-start justify-between gap-4 rounded-[24px] border-[#E6E0D6] bg-[#F4EFE6] p-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-editorial text-lg font-semibold text-[#232B26]">
              {tr('Main Maruti Dreamkits Website', 'मुख्य मारुति ड्रीमकिट्स वेबसाइट')}
            </p>
            <p className="mt-1 text-sm text-[#4C5A52]">
              {tr(
                'Explore consumer homecare offerings and services at marutidreamkits.com.',
                'मुख्य होमकेयर सेवाओं के लिए marutidreamkits.com पर जाएं।'
              )}
            </p>
          </div>
          <a
            href="https://marutidreamkits.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-[#D8D0C3] bg-white px-5 text-sm font-bold text-[#214C38] hover:bg-[#E4F1E7]"
          >
            Visit marutidreamkits.com
            <ExternalLink className="h-4 w-4" />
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
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C96B4B]">
            <Lock className="h-4 w-4" /> Privacy Policy
          </p>
          <h1 className="mt-2 font-editorial text-3xl font-semibold text-[#232B26]">Privacy & Confidentiality</h1>
        </div>
        <SurfaceCard className="space-y-4 rounded-[24px] border-[#E6E0D6] p-6 text-[15px] leading-relaxed text-[#4C5A52]">
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[#232B26]">1. Dedicated Nurse Portal Confidentiality</h2>
            <p className="mt-1">
              This platform is operated exclusively for Maruti Dreamkits nurses and verification staff. Nurse contact
              details, uploaded documents, and assignment logs are restricted to authorised coordinators and are never
              published publicly. Families seeking homecare services are served at marutidreamkits.com.
            </p>
          </div>
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[#232B26]">2. Nurse Verification & Documents</h2>
            <p className="mt-1">
              Documents uploaded by nurses (Photo ID, Address Proof, Nursing Qualifications, and optional Police
              Clearance) are accessed solely for verification, compliance review, and eligibility assessment via
              authenticated role-based access.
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
          <p className="text-sm font-semibold text-[#C96B4B]">Terms of Use</p>
          <h1 className="mt-2 font-editorial text-3xl font-semibold text-[#232B26]">Platform Terms & Guidelines</h1>
        </div>
        <SurfaceCard className="space-y-4 rounded-[24px] border-[#E6E0D6] p-6 text-[15px] leading-relaxed text-[#4C5A52]">
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[#232B26]">1. Nurses-Only Admin-Managed Platform</h2>
            <p className="mt-1">
              This portal is exclusively for nurses registering with Maruti Dreamkits. Submitting a nurse application
              does not automatically confirm a duty; assignments are confirmed only after eligibility review, Admin
              coordination, and mutual agreement. Families seeking homecare services should visit marutidreamkits.com.
            </p>
          </div>
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[#232B26]">2. Clinical Scope & Responsibility</h2>
            <p className="mt-1">
              Nurses must practise strictly within their verified qualifications and authorised care plans. Platform
              tools never diagnose, prescribe, or replace qualified medical judgement.
            </p>
          </div>
        </SurfaceCard>
      </div>
    </PublicShell>
  );
}
