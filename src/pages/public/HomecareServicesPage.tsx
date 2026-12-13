import { Link } from 'wouter';
import {
  Activity,
  ArrowRight,
  BedDouble,
  CalendarClock,
  ExternalLink,
  HeartHandshake,
  HeartPulse,
  Home,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Wind,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { InlineNotice } from '@/components/ui-kit';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';

const CARE_SPECIALTIES = [
  {
    name: 'Home Nursing',
    nameHi: 'होम नर्सिंग',
    desc: 'Medication reminders, vital signs checks, injections, and structured clinical nursing at home.',
    eligibility: 'ANM / GNM / B.Sc. Nursing preferred',
    icon: Stethoscope,
  },
  {
    name: 'Elderly Care',
    nameHi: 'बुजुर्ग देखभाल',
    desc: 'Compassionate daily routine support, walking assistance, companionship, and vitals tracking for seniors.',
    eligibility: 'Photo ID & Address Proof mandatory',
    icon: HeartPulse,
  },
  {
    name: 'Bedridden Patient Care',
    nameHi: 'बेडरिडन मरीज देखभाल',
    desc: 'Repositioning, sponge baths, hygiene care, feeding assistance, and pressure-sore prevention.',
    eligibility: 'Photo ID & caregiving experience',
    icon: BedDouble,
  },
  {
    name: 'Post-Hospitalisation Care',
    nameHi: 'अस्पताल से छुट्टी के बाद केयर',
    desc: 'Recovery support after discharge with wound dressing checks, vitals logs, and doctor-plan adherence.',
    eligibility: 'Nursing certificate preferred',
    icon: Activity,
  },
  {
    name: 'Stroke Recovery Support',
    nameHi: 'स्ट्रोक रिकवरी सहायता',
    desc: 'Guided home rehabilitation including physiotherapy exercises, swallow precautions, and mobility support.',
    eligibility: 'Experienced caregivers & nurses',
    icon: HeartHandshake,
  },
  {
    name: 'Specialised Nursing Care',
    nameHi: 'विशेष नर्सिंग केयर',
    desc: 'High-acuity clinical home nursing assigned only to clinically reviewed and qualified nursing professionals.',
    eligibility: 'Verified Nursing Council & clinical review',
    icon: ShieldCheck,
  },
  {
    name: 'Tracheostomy Care',
    nameHi: 'ट्रैकियोस्टोमी केयर',
    desc: 'Airway hygiene, suctioning assistance, and SpO2 monitoring subject to practical competency assessment.',
    eligibility: 'Qualified nurse + competency check',
    icon: Wind,
  },
  {
    name: 'Tube Feeding Support',
    nameHi: 'ट्यूब फीडिंग सहायता',
    desc: 'Safe PEG and Ryles tube feeding routines, hygiene protocols, and aspiration prevention.',
    eligibility: 'Qualified nurse + competency check',
    icon: Syringe,
  },
  {
    name: 'Palliative Care',
    nameHi: 'पैलिएटिव देखभाल',
    desc: 'Dignified comfort-focused home care supporting symptom tracking and compassionate family support.',
    eligibility: 'Experienced nurses & caregivers',
    icon: Home,
  },
  {
    name: 'Short & Long-Term Care',
    nameHi: 'छोटी और लंबी अवधि की ड्यूटी',
    desc: 'Flexible assignments ranging from 2–3 day relief shifts and weekly recovery to 1-year home care.',
    eligibility: 'Choose day, night, or live-in shifts',
    icon: CalendarClock,
  },
] as const;

export function HomecareServicesPage() {
  const { user } = useAuth();
  const { lang, tr } = useLanguage();

  const nurseActionHref = user
    ? user.role === 'admin' || user.role === 'clinical_reviewer'
      ? '/admin/duties'
      : '/nurse/duties'
    : '/register';

  return (
    <PublicShell>
      {/* 1. HERO SECTION — STRICTLY FOR NURSES */}
      <section className="border-b border-[#E8E2D7] bg-[#FBF9F5]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-sm font-semibold text-[#C96B4B]">
                {tr('Care Specialties · Exclusively for Nurses', 'देखभाल श्रेणियां · केवल नर्सों के लिए')}
              </p>
              <h1 className="mt-3 font-editorial text-3xl font-semibold leading-[1.12] text-[#232B26] sm:text-4xl lg:text-[48px] [text-wrap:balance]">
                {tr(
                  'Home-care specialties you can work in with Maruti Dreamkits.',
                  'मारुति ड्रीमकिट्स के साथ काम करने की होम-केयर श्रेणियां।'
                )}
              </h1>
              <p className="mt-4 max-w-2xl text-[16px] leading-[1.65] text-[#4C5A52]">
                {tr(
                  'Explore the 10 nursing and caregiving specialties available on our Nurse Portal. Register free, verify your documents, and apply for short-term or long-term duties matching your skills.',
                  'हमारे नर्स पोर्टल पर उपलब्ध 10 नर्सिंग और देखभाल श्रेणियां देखें। निःशुल्क पंजीकरण करें, दस्तावेज़ सत्यापित कराएं और अपने कौशल के अनुसार ड्यूटी चुनें।'
                )}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href={nurseActionHref}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#214C38] px-6 text-sm font-bold text-white transition-colors hover:bg-[#193A2B]"
                >
                  {user
                    ? tr('Browse Open Duties', 'उपलब्ध ड्यूटी देखें')
                    : tr('Join as a Nurse — Free', 'नर्स के रूप में जुड़ें — निःशुल्क')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/documents-required"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-[#D8D0C3] bg-white px-5 text-sm font-semibold text-[#232B26] transition-colors hover:bg-[#F4EFE6]"
                >
                  {tr('Check Required Documents', 'आवश्यक दस्तावेज़ देखें')}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-[28px] border border-[#E6E0D6] bg-[#F3EDE4]">
                <img
                  src="/src/assets/images/hertility_editorial_care_hands_1796769207195.jpg"
                  alt="Indian home-care nurse checking blood pressure warmly with a senior woman"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 10 NURSING CARE SPECIALTIES */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#C96B4B]">
              {tr('10 Clinical & Daily Care Areas', '10 क्लिनिकल और दैनिक देखभाल श्रेणियां')}
            </p>
            <h2 className="mt-1.5 font-editorial text-2xl font-semibold text-[#232B26] sm:text-3xl">
              {tr('Pick specialties that fit your training & comfort', 'अपने प्रशिक्षण और अनुभव के अनुसार श्रेणी चुनें')}
            </h2>
            <p className="mt-2 text-[15px] text-[#4C5A52]">
              {tr(
                'You can select multiple specialties inside your Nurse Profile once you sign up.',
                'साइन अप करने के बाद आप अपनी नर्स प्रोफ़ाइल में एक से अधिक श्रेणियां चुन सकती हैं।'
              )}
            </p>
          </div>
          <Link href="/how-it-works" className="text-sm font-bold text-[#214C38] underline-offset-4 hover:underline">
            {tr('How verification works →', 'सत्यापन कैसे होता है →')}
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CARE_SPECIALTIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <div
                key={cat.name}
                className="flex flex-col justify-between rounded-[22px] border border-[#E6E0D6] bg-white p-4 transition-colors hover:border-[#214C38]/40"
              >
                <div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4EFE6] text-[#214C38]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3.5 text-[15px] font-bold text-[#232B26]">
                    {lang === 'hi' ? cat.nameHi : cat.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4C5A52]">{cat.desc}</p>
                  <p className="mt-3 border-t border-[#F0EAE0] pt-2.5 text-[11px] font-semibold text-[#9A4D33]">
                    {cat.eligibility}
                  </p>
                </div>
                <Link
                  href={nurseActionHref}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#214C38] hover:underline"
                >
                  {user ? tr('View matching duties', 'संबंधित ड्यूटी देखें') : tr('Apply as a Nurse', 'नर्स के रूप में जुड़ें')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>

        <div className="mt-8">
          <InlineNotice
            tone="info"
            title={tr('Clinical Scope & Safety Verification', 'क्लिनिकल पात्रता और सुरक्षा सत्यापन')}
          >
            {tr(
              'High-acuity nursing specialties (such as Tracheostomy Care, Tube Feeding, and Specialised ICU Care) require verified nursing qualifications and clinical competency review before duty matching.',
              'विशेष नर्सिंग श्रेणियों (जैसे ट्रैकियोस्टोमी, ट्यूब फीडिंग और होम ICU) के लिए सत्यापित नर्सिंग योग्यता और क्लिनिकल दक्षता समीक्षा आवश्यक होती है।'
            )}
          </InlineNotice>
        </div>
      </section>

      {/* 3. CLEAR REDIRECT FOR HOMECARE REQUIREMENTS -> marutidreamkits.com */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[28px] bg-[#214C38] p-6 text-white sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-sm font-semibold text-[#B8DAC0]">
              {tr('Looking for Homecare? · marutidreamkits.com', 'परिवार के लिए होमकेयर चाहिए? · marutidreamkits.com')}
            </p>
            <h2 className="font-editorial text-2xl font-semibold text-white sm:text-3xl">
              {tr(
                'This platform is for Nurses only. Need homecare for a loved one?',
                'यह पोर्टल केवल नर्सों के लिए है। अपने परिवार के लिए होमकेयर चाहिए?'
              )}
            </h2>
            <p className="text-[15px] leading-relaxed text-[#E4F1E7]">
              {tr(
                'To request home nursing, elderly care, or post-surgery support for your family, please visit our main homecare website at marutidreamkits.com.',
                'अपने परिवार के लिए होम नर्सिंग, बुजुर्ग देखभाल या रिकवरी सेवा बुक करने के लिए कृपया हमारी मुख्य वेबसाइट marutidreamkits.com पर जाएं।'
              )}
            </p>
          </div>
          <a
            href="https://marutidreamkits.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-white px-7 text-sm font-bold text-[#214C38] transition-colors hover:bg-[#F4EFE6]"
          >
            {tr('Go to marutidreamkits.com', 'marutidreamkits.com पर जाएं')}
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </section>
    </PublicShell>
  );
}
