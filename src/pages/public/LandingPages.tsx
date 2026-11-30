import { Link } from 'wouter';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Handshake,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { SurfaceCard } from '@/components/ui-kit';
import { VerificationInfographic } from '@/components/VerificationInfographic';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';

export function WelcomePage() {
  const { user } = useAuth();
  const { tr } = useLanguage();

  const stages = [
    {
      num: '01',
      title: tr('Quick Sign-Up', 'तेज़ पंजीकरण'),
      points: [
        tr('Register with mobile OTP in 2 minutes', '2 मिनट में मोबाइल OTP से जुड़ें'),
        tr('Add your Nursing Credentials & skills', 'अपने नर्सिंग क्रेडेंशियल और कौशल जोड़ें'),
      ],
    },
    {
      num: '02',
      title: tr('Simple Verification', 'आसान सत्यापन'),
      points: [
        tr('Upload ID & address proof', 'पहचान पत्र और पता प्रमाण अपलोड करें'),
        tr('Nursing certificates are good to have', 'नर्सिंग प्रमाण-पत्र होना बेहतर (अनिवार्य नहीं)'),
      ],
    },
    {
      num: '03',
      title: tr('Family Match & Interview', 'परिवार से मैच और इंटरव्यू'),
      points: [
        tr('We arrange an intro session with families', 'हम परिवार के साथ इंटरव्यू सत्र तय करते हैं'),
        tr('Take bookings for 2 days, 1 week, or 1 year', '2 दिन, 1 सप्ताह या 1 साल की बुकिंग पाएं'),
      ],
    },
  ];

  return (
    <PublicShell>
      {/* Modern, Warm, App-like Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16 lg:px-8">
          <div className="space-y-5 lg:col-span-6">
            <p className="text-xs font-bold uppercase tracking-widest text-[#1BA39C]">
              {tr('Maruti Dreamkits • Home-Care Nurse Network', 'मारुति ड्रीमकिट्स • होम-केयर नर्स नेटवर्क')}
            </p>
            <h1 className="font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-[#172B4D] sm:text-5xl">
              {tr(
                'Connect with families who need home nursing care.',
                'होम नर्सिंग की ज़रूरत वाले परिवारों से सीधे जुड़ें।'
              )}
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-[#4A5D75]">
              {tr(
                'Create your free nurse profile, add your Nursing Credentials, and get matched with families for 2 days, 1 week, or long-term care—with a guided interview before every booking.',
                'अपनी निःशुल्क नर्स प्रोफ़ाइल बनाएं, नर्सिंग क्रेडेंशियल जोड़ें और 2 दिन, 1 सप्ताह या लंबी अवधि की होम-केयर बुकिंग के लिए परिवारों से जुड़ें।'
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={user ? (user.role === 'admin' ? '/admin/dashboard' : '/nurse/dashboard') : '/register'}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#145DA0] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0F487D]"
              >
                {user
                  ? tr('Open My Portal', 'मेरा पोर्टल खोलें')
                  : tr('Register as a Nurse — Free', 'नर्स के रूप में जुड़ें — निःशुल्क')}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex h-12 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
              >
                {tr('Sign In', 'साइन इन')}
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-5">
              <div>
                <p className="font-mono text-xl font-bold text-[#172B4D] sm:text-2xl">
                  {tr('2d – 1yr', '2 दिन – 1 साल')}
                </p>
                <p className="mt-0.5 text-xs text-[#4A5D75]">
                  {tr('Flexible care durations', 'लचीली बुकिंग अवधि')}
                </p>
              </div>
              <div>
                <p className="font-mono text-xl font-bold text-[#172B4D] sm:text-2xl">100%</p>
                <p className="mt-0.5 text-xs text-[#4A5D75]">
                  {tr('Free nurse registration', 'निःशुल्क नर्स पंजीकरण')}
                </p>
              </div>
              <div>
                <p className="font-mono text-xl font-bold text-[#172B4D] sm:text-2xl">1-on-1</p>
                <p className="mt-0.5 text-xs text-[#4A5D75]">
                  {tr('Arranged family interview', 'परिवार के साथ इंटरव्यू सत्र')}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/natural_nurse_portrait_1795998701878.jpg"
                alt="Indian home-care nurse smiling warmly with an elderly patient at home"
                referrerPolicy="no-referrer"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Clean, Easy-to-Read 3-Stage Onboarding */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#1BA39C]">
              {tr('Simple 3-Step Start', 'आसान 3 चरण')}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#172B4D] sm:text-3xl">
              {tr('Transparent 3-stage onboarding', 'पारदर्शी 3-चरणीय ऑनबोर्डिंग')}
            </h2>
          </div>
          <Link
            href="/how-it-works"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#145DA0] hover:underline"
          >
            {tr('See animated walkthrough', 'एनिमेटेड प्रक्रिया देखें')}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {stages.map((s) => (
            <SurfaceCard key={s.num} className="p-6">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F4FB] font-mono text-sm font-bold text-[#145DA0]">
                  {s.num}
                </span>
                <span className="h-px flex-1 mx-3 bg-slate-100" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-[#172B4D]">{s.title}</h3>
              <ul className="mt-3 space-y-2">
                {s.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2 text-sm text-[#4A5D75]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1BA39C]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </SurfaceCard>
          ))}
        </div>
      </section>

      {/* Why Nurses Join — Visual Cards with Natural Photography */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
            <div className="space-y-3">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/natural_family_care_1795998703388.jpg"
                  alt="Indian nurse meeting a family for a friendly home-care introduction session"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
              <div className="flex items-center gap-2 text-[#145DA0]">
                <Handshake className="h-4 w-4" />
                <h3 className="text-base font-bold text-[#172B4D]">
                  {tr('Guided Family Interviews', 'परिवार के साथ इंटरव्यू सत्र')}
                </h3>
              </div>
              <p className="text-sm text-[#4A5D75]">
                {tr(
                  'Families choose based on preference and we arrange an introduction call or visit before you accept.',
                  'परिवार अपनी पसंद से चुनते हैं और बुकिंग से पहले हम आपके साथ इंटरव्यू सत्र तय करते हैं।'
                )}
              </p>
            </div>

            <div className="space-y-3">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/natural_nurse_flexibility_1795998702901.jpg"
                  alt="Two Indian nurses smiling while reviewing flexible shifts on a smartphone"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
              <div className="flex items-center gap-2 text-[#1BA39C]">
                <CalendarClock className="h-4 w-4" />
                <h3 className="text-base font-bold text-[#172B4D]">
                  {tr('Short or Long-Term Bookings', 'कम या लंबी अवधि की बुकिंग')}
                </h3>
              </div>
              <p className="text-sm text-[#4A5D75]">
                {tr(
                  'Work on your schedule—2 days, 3 days, 1 week, or 1 year home care based on your availability.',
                  'अपनी सुविधा अनुसार 2 दिन, 3 दिन, 1 सप्ताह या 1 साल तक की होम-केयर बुकिंग चुनें।'
                )}
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#F8FBFD] p-6">
              <div className="space-y-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#145DA0] text-white">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-[#172B4D]">
                  {tr('Get Verified with Maruti Dreamkits', 'मारुति ड्रीमकिट्स से वेरिफाइड बनें')}
                </h3>
                <p className="text-sm leading-relaxed text-[#4A5D75]">
                  {tr(
                    'Stand out to families looking for trusted care. Sign in to complete your profile and unlock verification inside your dashboard.',
                    'विश्वसनीय देखभाल खोज रहे परिवारों के बीच अलग पहचान बनाएं। साइन इन करके अपना प्रोफ़ाइल पूरा करें और वेरिफाइड बनें।'
                  )}
                </p>
              </div>

              <div className="mt-6 space-y-2.5">
                <Link
                  href="/register"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145DA0] px-4 text-sm font-semibold text-white hover:bg-[#0F487D]"
                >
                  <UserPlus className="h-4 w-4" />
                  {tr('Create Free Profile', 'निःशुल्क प्रोफ़ाइल बनाएं')}
                </Link>
                <a
                  href="https://marutidreamkits.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  {tr('Looking to hire a nurse? Visit marutidreamkits.com', 'नर्स चाहिए? marutidreamkits.com पर जाएं')}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

export function HowItWorksPage() {
  const { tr } = useLanguage();

  const steps = [
    {
      num: '01',
      title: tr('Register & Verify OTP', 'पंजीकरण और OTP सत्यापन'),
      desc: tr('Sign up with your name, email, and 10-digit mobile number.', 'अपने नाम, ईमेल और मोबाइल नंबर से तुरंत जुड़ें।'),
    },
    {
      num: '02',
      title: tr('Add Profile & Nursing Credentials', 'प्रोफ़ाइल और नर्सिंग क्रेडेंशियल'),
      desc: tr('Share your skills, experience, city, and preferred shifts.', 'अपना अनुभव, कौशल, शहर और पसंदीदा शिफ्ट चुनें।'),
    },
    {
      num: '03',
      title: tr('Upload Basic Documents', 'ज़रूरी दस्तावेज़ अपलोड करें'),
      desc: tr('ID & Address Proof are mandatory; nursing certificates are good to have.', 'पहचान और पता अनिवार्य हैं; नर्सिंग प्रमाण-पत्र होना बेहतर है।'),
    },
    {
      num: '04',
      title: tr('Quick Safety Check & Consent', 'सुरक्षा जांच और सहमति'),
      desc: tr('Answer 10 practical home-care questions and submit verification consent.', '10 आसान होम-केयर सवालों के जवाब दें और सहमति सबमिट करें।'),
    },
    {
      num: '05',
      title: tr('Get Verified with Maruti Dreamkits & Meet Families', 'वेरिफाइड बनें और परिवारों से जुड़ें'),
      desc: tr('Once approved, we arrange family interviews for 2-day, weekly, or long-term bookings.', 'स्वीकृति के बाद हम 2 दिन, साप्ताहिक या लंबी बुकिंग के लिए इंटरव्यू तय करते हैं।'),
    },
  ];

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#1BA39C]">
            {tr('How It Works', 'कैसे काम करता है')}
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-[#172B4D]">
            {tr('How Maruti Dreamkits Nurse Verification Works', 'मारुति ड्रीमकिट्स नर्स सत्यापन कैसे काम करता है')}
          </h1>
          <p className="mt-1.5 text-sm text-[#4A5D75]">
            {tr(
              'Fast, friendly onboarding designed to connect nurses with Indian families smoothly.',
              'नर्सों को परिवारों से आसानी से जोड़ने के लिए सरल और तेज़ प्रक्रिया।'
            )}
          </p>
        </div>

        {/* Animated Interactive Infographic */}
        <VerificationInfographic />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {steps.map((s) => (
            <SurfaceCard key={s.num} className="p-5">
              <span className="font-mono text-xs font-bold text-[#1BA39C]">
                {tr(`STEP ${s.num}`, `चरण ${s.num}`)}
              </span>
              <h2 className="mt-1 text-base font-bold text-[#172B4D]">{s.title}</h2>
              <p className="mt-1 text-sm text-[#4A5D75]">{s.desc}</p>
            </SurfaceCard>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div>
            <h3 className="text-base font-bold text-[#172B4D]">
              {tr('Ready to join Maruti Dreamkits?', 'क्या आप मारुति ड्रीमकिट्स से जुड़ने के लिए तैयार हैं?')}
            </h3>
            <p className="mt-0.5 text-sm text-[#4A5D75]">
              {tr('Save your draft anytime and finish at your own pace.', 'किसी भी समय ड्राफ्ट सेव करें और अपनी सुविधा से पूरा करें।')}
            </p>
          </div>
          <Link
            href="/register"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D]"
          >
            {tr('Join as a Nurse', 'नर्स के रूप में जुड़ें')}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}

export function DocumentsRequiredPage() {
  const { tr } = useLanguage();

  const docs = [
    {
      key: 'government_id',
      label: tr('Government Photo ID', 'सरकारी फोटो पहचान पत्र'),
      subtitle: tr('Aadhaar, PAN, Voter ID, or Passport', 'आधार, पैन, वोटर आईडी या पासपोर्ट'),
      required: true,
    },
    {
      key: 'address_proof',
      label: tr('Current Address Proof', 'वर्तमान पते का प्रमाण'),
      subtitle: tr('Aadhaar, Utility Bill, or Rent Agreement', 'आधार, बिजली बिल या रेंट एग्रीमेंट'),
      required: true,
    },
    {
      key: 'nursing_certificate',
      label: tr('Nursing Qualification Certificate', 'नर्सिंग योग्यता प्रमाण-पत्र'),
      subtitle: tr('ANM, GNM, or B.Sc. Nursing certificate', 'ANM, GNM या B.Sc. नर्सिंग प्रमाण-पत्र'),
      required: false,
    },
    {
      key: 'council_registration',
      label: tr('Nursing Council Registration Certificate', 'नर्सिंग काउंसिल पंजीकरण प्रमाण-पत्र'),
      subtitle: tr('Valid registration copy if available', 'यदि उपलब्ध हो तो वैध पंजीकरण प्रति'),
      required: false,
    },
    {
      key: 'experience_letter',
      label: tr('Experience / Relieving Letter', 'अनुभव प्रमाण-पत्र'),
      subtitle: tr('Hospital, clinic, or home-care experience', 'अस्पताल, क्लिनिक या होम-केयर अनुभव'),
      required: false,
    },
    {
      key: 'police_verification_doc',
      label: tr('Police Clearance / Verification Document', 'पुलिस सत्यापन प्रमाण-पत्र'),
      subtitle: tr('Existing police clearance if available', 'यदि पहले से उपलब्ध हो'),
      required: false,
    },
  ];

  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#1BA39C]">
            {tr('Simple Checklist', 'सरल सूची')}
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-[#172B4D]">
            {tr('Documents Checklist', 'दस्तावेज़ों की सूची')}
          </h1>
          <p className="mt-1.5 text-sm text-[#4A5D75]">
            {tr(
              'Only Photo ID and Address Proof are mandatory to get started. Nursing & police documents are good to have and help you get matched faster.',
              'शुरू करने के लिए केवल फोटो पहचान पत्र और पते का प्रमाण अनिवार्य है। नर्सिंग और पुलिस दस्तावेज़ वैकल्पिक (होना बेहतर) हैं।'
            )}
          </p>
        </div>

        <div className="space-y-3">
          {docs.map((doc) => (
            <SurfaceCard key={doc.key} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8F4FB] text-[#145DA0]">
                  <ClipboardCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#172B4D]">{doc.label}</h2>
                  <p className="text-xs text-[#4A5D75]">{doc.subtitle}</p>
                </div>
              </div>

              <span
                className={`w-fit shrink-0 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                  doc.required
                    ? 'border-blue-200 bg-blue-50 text-[#145DA0]'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {doc.required
                  ? tr('Mandatory', 'अनिवार्य')
                  : tr('Not mandatory • Good to have', 'अनिवार्य नहीं • होना बेहतर')}
              </span>
            </SurfaceCard>
          ))}
        </div>

        <div className="flex justify-end">
          <Link
            href="/register"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D]"
          >
            {tr('Start Registration', 'पंजीकरण शुरू करें')}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
