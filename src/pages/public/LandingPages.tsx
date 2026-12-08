import { useState } from 'react';
import { Link } from 'wouter';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Baby,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Handshake,
  HeartPulse,
  Home,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
  UserPlus,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { SurfaceCard } from '@/components/ui-kit';
import { VerificationInfographic } from '@/components/VerificationInfographic';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';

const HERO_NURSE_IMG = '/src/assets/images/hertility_editorial_nurse_hero_1796769206605.jpg';
const CARE_HANDS_IMG = '/src/assets/images/hertility_editorial_care_hands_1796769207195.jpg';
const FLEX_NURSES_IMG = '/src/assets/images/natural_nurse_flexibility_1795998702901.jpg';
const FAMILY_INTRO_IMG = '/src/assets/images/natural_family_care_1795998703388.jpg';
const PORTRAIT_SMILE_IMG = '/src/assets/images/natural_nurse_portrait_1795998701878.jpg';

function EditorialPhoto({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#E4F1E7] via-[#F4EFE6] to-[#F5E9E0] p-8 text-center ${className}`}
      >
        <HeartPulse className="h-10 w-10 text-[#214C38]" />
        <p className="mt-3 font-editorial text-lg font-medium text-[#214C38]">Maruti Dreamkits</p>
        <p className="mt-1 text-xs text-[#4C5A52]">{alt}</p>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function WelcomePage() {
  const { user } = useAuth();
  const { tr } = useLanguage();

  const portalHref = user
    ? user.role === 'admin' || user.role === 'clinical_reviewer'
      ? '/admin/dashboard'
      : '/nurse/dashboard'
    : '/register';

  // Interactive 3-Step Nurse Fit Finder (Hertility-style guided self-check)
  const [quizStep, setQuizStep] = useState<0 | 1 | 2 | 3>(0);
  const [selectedCare, setSelectedCare] = useState<string>('elderly');
  const [selectedShift, setSelectedShift] = useState<string>('day-12');
  const [selectedDocs, setSelectedDocs] = useState<string>('basic');

  // Interactive Step-by-Step Editorial Explorer
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  // Interactive Specialty Explorer
  const [activeSpecialtyId, setActiveSpecialtyId] = useState('elderly');

  // Interactive FAQ Accordion
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const careOptions = [
    {
      id: 'elderly',
      label: tr('Elderly & Daily Care', 'बुजुर्ग और दैनिक देखभाल'),
      hint: tr('Mobility, medicines & gentle company', 'दवाइयां, सहारा और दैनिक देखभाल'),
      icon: HeartPulse,
    },
    {
      id: 'post-op',
      label: tr('Post-Surgery Recovery', 'सर्जरी के बाद रिकवरी'),
      hint: tr('Wound care, vitals & discharge recovery', 'ड्रेसिंग, वाइटल्स और रिकवरी सहायता'),
      icon: Activity,
    },
    {
      id: 'mother-baby',
      label: tr('Mother & Newborn Care', 'माँ और शिशु देखभाल'),
      hint: tr('Postnatal support & newborn routines', 'प्रसव के बाद माँ व नवजात की देखभाल'),
      icon: Baby,
    },
    {
      id: 'icu',
      label: tr('ICU & Specialised Care', 'होम ICU और विशेष देखभाल'),
      hint: tr('Oxygen, tube feeding & high-skill duties', 'ऑक्सीजन, ट्यूब फीडिंग और विशेषज्ञ केयर'),
      icon: Stethoscope,
    },
  ];

  const shiftOptions = [
    {
      id: 'short',
      label: tr('Short Shifts (2–7 Days)', 'छोटी ड्यूटी (2–7 दिन)'),
      hint: tr('Flexible recovery or respite bookings', 'लचीली और कम अवधि की बुकिंग'),
    },
    {
      id: 'day-12',
      label: tr('12-Hour Day Duty', '12-घंटे डे शिफ्ट'),
      hint: tr('Predictable daytime hours near your home', 'दिन के समय अपने क्षेत्र में काम'),
    },
    {
      id: 'night-12',
      label: tr('12-Hour Night Duty', '12-घंटे नाइट शिफ्ट'),
      hint: tr('Overnight monitoring & calm care routines', 'रात में शांत देखभाल और निगरानी'),
    },
    {
      id: 'long-term',
      label: tr('Monthly / Live-In Care', 'मासिक / लिव-इन केयर'),
      hint: tr('Steady income with 1 to 12 month assignments', '1 से 12 महीने तक स्थिर कार्य'),
    },
  ];

  const docOptions = [
    {
      id: 'basic',
      label: tr('Photo ID & Address Proof', 'फोटो आईडी और पता प्रमाण'),
      hint: tr('Aadhaar, PAN, Voter ID or Utility Bill — enough to start today', 'आधार, पैन या बिजली बिल — आज शुरू करने के लिए पर्याप्त'),
    },
    {
      id: 'nursing',
      label: tr('ID + ANM / GNM / B.Sc. Certificate', 'आईडी + ANM / GNM / B.Sc. प्रमाण-पत्र'),
      hint: tr('Helps unlock clinical recovery & post-surgery duties', 'क्लिनिकल और पोस्ट-सर्जरी ड्यूटी के लिए उपयोगी'),
    },
    {
      id: 'council',
      label: tr('ID + Nursing Council Registration', 'आईडी + नर्सिंग काउंसिल पंजीकरण'),
      hint: tr('Best for specialised nursing & high-acuity care opportunities', 'विशेषज्ञ और उच्च-स्तरीय नर्सिंग अवसरों के लिए श्रेष्ठ'),
    },
  ];

  const journeySteps = [
    {
      num: '01',
      shortTab: tr('Sign Up Free', 'निःशुल्क जुड़ें'),
      heading: tr('Create your nurse profile in 2 minutes', '2 मिनट में अपनी नर्स प्रोफ़ाइल बनाएं'),
      summary: tr(
        'Sign up with your mobile number and a quick 6-digit OTP. Zero registration fee, and you can save your draft anytime.',
        'अपने मोबाइल नंबर और 6-अंकों के OTP से निःशुल्क जुड़ें। आप अपनी जानकारी कभी भी सेव कर सकते हैं।'
      ),
      bullets: [
        tr('Add your city, preferred shifts, and care experience', 'अपना शहर, पसंदीदा शिफ्ट और अनुभव जोड़ें'),
        tr('100% free nurse registration — no hidden fees', 'नर्सों के लिए 100% निःशुल्क पंजीकरण'),
        tr('Clear English & Hindi interface designed for mobile', 'मोबाइल के लिए सरल हिंदी और अंग्रेजी इंटरफ़ेस'),
      ],
      cta: user ? tr('Open My Profile', 'मेरी प्रोफ़ाइल खोलें') : tr('Register Free', 'निःशुल्क पंजीकरण'),
      href: user ? '/nurse/profile' : '/register',
      image: FLEX_NURSES_IMG,
      alt: 'Two Indian nurses registering on mobile in a bright room',
    },
    {
      num: '02',
      shortTab: tr('2 Simple Docs', '2 आसान दस्तावेज़'),
      heading: tr('Start with just Photo ID & Address Proof', 'सिर्फ़ फोटो आईडी और पते के प्रमाण से शुरू करें'),
      summary: tr(
        'We keep paperwork simple and private. Only two basic documents are mandatory to submit your profile for review.',
        'कागज़ी प्रक्रिया बेहद सरल और गोपनीय है। समीक्षा के लिए केवल दो बुनियादी दस्तावेज़ अनिवार्य हैं।'
      ),
      bullets: [
        tr('Mandatory: Government Photo ID & Current Address Proof', 'अनिवार्य: सरकारी फोटो आईडी और वर्तमान पता प्रमाण'),
        tr('Optional (good to have): Nursing degree, Council & Police copy', 'वैकल्पिक: नर्सिंग डिग्री, काउंसिल और पुलिस कॉपी'),
        tr('Files are encrypted and never shared publicly', 'आपके दस्तावेज़ सुरक्षित हैं और कभी सार्वजनिक नहीं होते'),
      ],
      cta: tr('View Document Checklist', 'दस्तावेज़ सूची देखें'),
      href: '/documents-required',
      image: CARE_HANDS_IMG,
      alt: 'Indian home-care nurse gently checking blood pressure for an elderly woman',
    },
    {
      num: '03',
      shortTab: tr('Family Interview', 'परिवार इंटरव्यू'),
      heading: tr('Meet the family before you say yes', 'ड्यूटी स्वीकार करने से पहले परिवार से मिलें'),
      summary: tr(
        'You are never pushed into a booking. Our coordinator arranges a calm introduction session so both sides feel comfortable.',
        'आप पर कोई दबाव नहीं है। हमारी टीम परिवार के साथ एक परिचय सत्र तय करती है ताकि आप निश्चिंत होकर निर्णय लें।'
      ),
      bullets: [
        tr('Review shift hours, locality, and care needs first', 'पहले शिफ्ट का समय, क्षेत्र और देखभाल की ज़रूरत जानें'),
        tr('Guided family introduction managed by our Admin desk', 'एडमिन टीम द्वारा सुरक्षित परिवार परिचय'),
        tr('Accept 2-day, weekly, monthly, or 1-year assignments', '2 दिन, साप्ताहिक, मासिक या 1 साल की ड्यूटी चुनें'),
      ],
      cta: tr('See Full Walkthrough', 'पूरी प्रक्रिया देखें'),
      href: '/how-it-works',
      image: FAMILY_INTRO_IMG,
      alt: 'Indian nurse meeting a family warmly in their living room',
    },
    {
      num: '04',
      shortTab: tr('Get Verified', 'वेरिफाइड बनें'),
      heading: tr('Earn trust with the optional Verified Badge', 'वैकल्पिक वेरिफाइड बैज से अधिक भरोसा पाएं'),
      summary: tr(
        'Once your profile is approved, you can optionally apply for practical skill verification to stand out to families.',
        'प्रोफ़ाइल स्वीकृत होने के बाद आप वैकल्पिक वेरिफाइड बैज के लिए आवेदन कर परिवारों के बीच अलग पहचान बना सकती हैं।'
      ),
      bullets: [
        tr('Completely optional — never required to join free', 'पूरी तरह वैकल्पिक — जुड़ने के लिए अनिवार्य नहीं'),
        tr('Covers human clinical verification & practical assessment', 'क्लिनिकल सत्यापन और व्यावहारिक मूल्यांकन शामिल'),
        tr('Manage daily tasks & vitals in your clean Care Workspace', 'दैनिक केयर टास्क और वाइटल्स आसान वर्कस्पेस में दर्ज करें'),
      ],
      cta: user ? tr('Open Verified Badge', 'वेरिफाइड बैज देखें') : tr('Sign In to Portal', 'पोर्टल में लॉगिन करें'),
      href: user ? '/nurse/verified-badge' : '/login',
      image: PORTRAIT_SMILE_IMG,
      alt: 'Trusted Indian nurse smiling with an elderly woman at home',
    },
  ];

  const specialties = [
    {
      id: 'elderly',
      title: tr('Elderly Care', 'बुजुर्ग देखभाल'),
      short: tr('Daily support & companionship', 'दैनिक सहायता और साथ'),
      icon: HeartPulse,
      tint: 'bg-[#F5EBE2]',
      iconTint: 'bg-white text-[#9A4D33]',
      shiftRange: tr('12-Hour Day / Night · Monthly · Live-In', '12-घंटे दिन/रात · मासिक · लिव-इन'),
      docNote: tr('Photo ID & Address Proof mandatory; caregiving experience welcomed.', 'फोटो आईडी व पता अनिवार्य; देखभाल का अनुभव उपयोगी।'),
      tasks: [
        tr('Daily medication reminders & blood pressure checks', 'दैनिक दवाइयों की याद और बीपी जांच'),
        tr('Walking support, hygiene assistance & meal routines', 'चलने-फिरने में सहारा, स्वच्छता और भोजन दिनचर्या'),
        tr('Warm companionship & regular updates to family', 'स्नेहपूर्ण साथ और परिवार को नियमित जानकारी'),
      ],
    },
    {
      id: 'post-op',
      title: tr('Post-Surgery', 'सर्जरी रिकवरी'),
      short: tr('Safe healing at home', 'घर पर सुरक्षित रिकवरी'),
      icon: Activity,
      tint: 'bg-[#E4F1E7]',
      iconTint: 'bg-white text-[#214C38]',
      shiftRange: tr('2–14 Days Short Recovery · 12-Hour Shifts', '2–14 दिन रिकवरी · 12-घंटे शिफ्ट'),
      docNote: tr('ANM / GNM / B.Sc. Nursing certificate strongly preferred.', 'ANM / GNM / B.Sc. नर्सिंग प्रमाण-पत्र बेहतर है।'),
      tasks: [
        tr('Surgical dressing checks & infection vigilance', 'सर्जरी ड्रेसिंग जांच और संक्रमण से बचाव'),
        tr('Vitals tracking (BP, pulse, temperature, SpO2)', 'वाइटल्स ट्रैकिंग (बीपी, पल्स, तापमान, SpO2)'),
        tr('Gentle mobility & doctor discharge-plan support', 'डॉक्टर के निर्देशानुसार रिकवरी और मोबिलिटी सहायता'),
      ],
    },
    {
      id: 'mother-baby',
      title: tr('Mother & Baby', 'माँ और शिशु'),
      short: tr('Postnatal & newborn comfort', 'प्रसवोत्तर और नवजात देखभाल'),
      icon: Baby,
      tint: 'bg-[#F5E9EC]',
      iconTint: 'bg-white text-[#8B3B52]',
      shiftRange: tr('1 Week · 1 Month · 3-Month Postnatal Care', '1 सप्ताह · 1 महीना · 3 महीने की देखभाल'),
      docNote: tr('Photo ID & Address mandatory; maternal / newborn experience helpful.', 'फोटो आईडी व पता अनिवार्य; माँ-शिशु अनुभव उपयोगी।'),
      tasks: [
        tr('Gentle newborn bathing, swaddling & sleep comfort', 'नवजात को स्नान, आराम और नींद की दिनचर्या'),
        tr('Postnatal mother rest, hydration & recovery support', 'प्रसव के बाद माँ के आराम और रिकवरी में मदद'),
        tr('Calm night-shift routines for new parents', 'नए माता-पिता के लिए शांत नाइट-शिफ्ट सहायता'),
      ],
    },
    {
      id: 'icu',
      title: tr('ICU at Home', 'होम ICU केयर'),
      short: tr('High-skill clinical nursing', 'उच्च-कौशल क्लिनिकल केयर'),
      icon: Stethoscope,
      tint: 'bg-[#E7EFEA]',
      iconTint: 'bg-white text-[#1E4B3B]',
      shiftRange: tr('12-Hour Rotations · 24-Hour Skilled Coverage', '12-घंटे रोटेशन · 24-घंटे विशेषज्ञ केयर'),
      docNote: tr('Verified nursing qualification & clinical competency review required.', 'सत्यापित नर्सिंग योग्यता और क्लिनिकल समीक्षा आवश्यक।'),
      tasks: [
        tr('Oxygen therapy, nebulisation & continuous SpO2 checks', 'ऑक्सीजन थेरेपी, नेबुलाइज़ेशन और SpO2 निगरानी'),
        tr('PEG / Ryles tube feeding & catheter hygiene protocols', 'PEG / राइल्स ट्यूब फीडिंग और कैथेटर देखभाल'),
        tr('Structured vital logs & timely escalation to Admin desk', 'सटीक वाइटल लॉग और समय पर सूचना'),
      ],
    },
    {
      id: 'long-term',
      title: tr('Long-Term Care', 'लंबी देखभाल'),
      short: tr('Bedridden & stroke recovery', 'बेडरिडन और स्ट्रोक रिकवरी'),
      icon: Home,
      tint: 'bg-[#F3EFE6]',
      iconTint: 'bg-white text-[#5D4C36]',
      shiftRange: tr('1 Month · 6 Months · 1 Year Assignments', '1 महीना · 6 महीने · 1 साल की ड्यूटी'),
      docNote: tr('Steady assignments with Admin support throughout the care plan.', 'पूरी अवधि के दौरान एडमिन टीम का निरंतर सहयोग।'),
      tasks: [
        tr('Repositioning, sponge baths & pressure-sore prevention', 'करवट बदलना, स्पंज बाथ और बेड-सोर से बचाव'),
        tr('Physiotherapy & swallow-therapy daily exercises', 'फिजियोथेरेपी और दैनिक व्यायाम में सहायता'),
        tr('Consistent daily task checklist inside the Nurse Portal', 'नर्स पोर्टल में सरल दैनिक टास्क चेकलिस्ट'),
      ],
    },
  ];

  const faqs = [
    {
      q: tr('Is nurse registration on Maruti Dreamkits really free?', 'क्या मारुति ड्रीमकिट्स पर नर्स पंजीकरण सच में निःशुल्क है?'),
      a: tr(
        'Yes. Creating your account, building your profile, uploading documents, and applying for suitable home-care opportunities is completely free for nurses.',
        'हाँ। खाता बनाना, प्रोफ़ाइल भरना, दस्तावेज़ अपलोड करना और उपयुक्त होम-केयर अवसरों के लिए आवेदन करना पूरी तरह निःशुल्क है।'
      ),
    },
    {
      q: tr('Which documents do I must have to get started?', 'शुरू करने के लिए कौन से दस्तावेज़ अनिवार्य हैं?'),
      a: tr(
        'Only two documents are mandatory: a Government Photo ID (such as Aadhaar, PAN, Voter ID, or Passport) and Current Address Proof. Nursing certificates, council registration, and police clearance are helpful and optional to begin.',
        'केवल दो दस्तावेज़ अनिवार्य हैं: सरकारी फोटो आईडी (आधार, पैन, वोटर आईडी या पासपोर्ट) और वर्तमान पते का प्रमाण। नर्सिंग प्रमाण-पत्र, काउंसिल पंजीकरण और पुलिस सत्यापन वैकल्पिक हैं।'
      ),
    },
    {
      q: tr('Will I get to meet the family before accepting a duty?', 'क्या ड्यूटी स्वीकार करने से पहले मैं परिवार से मिल सकती हूँ?'),
      a: tr(
        'Yes. Every assignment goes through Maruti Dreamkits Admin coordination and a guided family introduction session so you know the shift timings, care routine, and comfort level before confirming.',
        'हाँ। हर ड्यूटी से पहले हमारी एडमिन टीम परिवार के साथ एक परिचय इंटरव्यू तय करती है ताकि आप शिफ्ट और देखभाल की जानकारी समझकर ही हाँ कहें।'
      ),
    },
    {
      q: tr('How long are the home-care assignments?', 'होम-केयर ड्यूटी कितने दिनों की होती है?'),
      a: tr(
        'You choose what fits your schedule — from short 2–3 day and 1-week post-surgery shifts to monthly or 1-year ongoing care duties.',
        'आप अपनी सुविधा के अनुसार चुन सकती हैं — 2–3 दिन या 1 सप्ताह की छोटी रिकवरी शिफ्ट से लेकर मासिक या 1 साल की लंबी ड्यूटी तक।'
      ),
    },
    {
      q: tr('Are my personal ID documents safe and private?', 'क्या मेरे व्यक्तिगत दस्तावेज़ सुरक्षित और गोपनीय रहेंगे?'),
      a: tr(
        'Yes. Uploaded files are kept in private authenticated storage, never posted publicly, and accessed only by you and authorised Maruti Dreamkits verification staff with full audit logging.',
        'हाँ। आपके दस्तावेज़ पूरी तरह निजी और सुरक्षित स्टोरेज में रहते हैं, कभी सार्वजनिक नहीं किए जाते और केवल अधिकृत सत्यापन टीम द्वारा ही देखे जाते हैं।'
      ),
    },
  ];

  const activeJourney = journeySteps[activeStepIdx];
  const activeSpecialty = specialties.find((s) => s.id === activeSpecialtyId) || specialties[0];
  const chosenCareObj = careOptions.find((c) => c.id === selectedCare) || careOptions[0];
  const chosenShiftObj = shiftOptions.find((s) => s.id === selectedShift) || shiftOptions[0];
  const chosenDocsObj = docOptions.find((d) => d.id === selectedDocs) || docOptions[0];

  const scrollToFitFinder = () => {
    document.getElementById('nurse-fit-finder')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <PublicShell>
      {/* =====================================================================
          1. HERTILITY-INSPIRED WARM EDITORIAL HERO (Unified Desktop & Mobile)
      ===================================================================== */}
      <section className="border-b border-[#E8E2D7] bg-[#FBF9F5]">
        <div className="mx-auto max-w-7xl px-4 pt-8 pb-10 sm:px-6 lg:px-8 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Editorial Copy Column */}
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-semibold text-[#C96B4B]">
                {tr('Maruti Dreamkits · Home Nursing Portal', 'मारुति ड्रीमकिट्स · होम नर्सिंग पोर्टल')}
              </p>

              <h1 className="mt-3 font-editorial text-[34px] font-semibold leading-[1.12] text-[#232B26] sm:text-5xl lg:text-[54px] [text-wrap:balance]">
                {tr(
                  'Home nursing work, built around your life.',
                  'आपकी सुविधा और सम्मान के साथ होम नर्सिंग काम।'
                )}
              </h1>

              <p className="mt-4 max-w-xl text-[16px] leading-[1.65] text-[#4C5A52] sm:text-[17px]">
                {tr(
                  'Register free in 2 minutes. Meet Indian families in a guided interview before you accept, and choose 2-day, weekly, or long-term care duties near you.',
                  '2 मिनट में निःशुल्क जुड़ें। बुकिंग से पहले परिवार से इंटरव्यू में मिलें और अपने शहर में 2 दिन, साप्ताहिक या लंबी होम-केयर ड्यूटी चुनें।'
                )}
              </p>

              {/* Single Primary CTA + Calm Interactive Jump Link */}
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                <Link
                  href={portalHref}
                  className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#214C38] px-7 text-[15px] font-bold text-white transition-all hover:bg-[#193A2B] active:scale-[0.98]"
                >
                  {user
                    ? tr('Open My Portal', 'मेरा पोर्टल खोलें')
                    : tr('Join as a Nurse — Free', 'नर्स के रूप में जुड़ें — निःशुल्क')}
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <button
                  type="button"
                  onClick={scrollToFitFinder}
                  className="inline-flex h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#D8D0C3] bg-white px-6 text-[15px] font-semibold text-[#232B26] transition-colors hover:bg-[#F3EDE4] cursor-pointer"
                >
                  {tr('Take 30-second Fit Check', '30-सेकंड फिट जांच करें')}
                  <ChevronDown className="h-4 w-4 text-[#214C38]" />
                </button>
              </div>

              {/* Clean unboxed inline trust markers (Zero-Pill Discipline) */}
              <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] font-medium text-[#5A665F]">
                <span>{tr('Free for nurses', 'नर्सों के लिए निःशुल्क')}</span>
                <span aria-hidden="true">·</span>
                <span>{tr('Only Photo ID & Address mandatory', 'केवल आईडी और पता अनिवार्य')}</span>
                <span aria-hidden="true">·</span>
                <span>{tr('Admin-guided family interviews', 'गाइडेड परिवार इंटरव्यू')}</span>
              </div>
            </div>

            {/* Warm Editorial Portrait Column */}
            <div className="lg:col-span-6">
              <div className="relative h-full overflow-hidden rounded-[28px] border border-[#E6E0D6] bg-[#F3EDE4]">
                <EditorialPhoto
                  src={HERO_NURSE_IMG}
                  alt="Confident Indian nurse smiling warmly in a sunlit living room"
                  className="h-[280px] w-full object-cover object-center sm:h-[380px] lg:h-full lg:min-h-[430px]"
                />
              </div>
            </div>
          </div>

          {/* 4 Thumb-Friendly Editorial Quick Action Tiles (Full-width row below Hero split) */}
          <div className="mt-8 grid grid-cols-2 gap-3.5 lg:mt-11 lg:grid-cols-4 lg:gap-5">
            <Link
              href={portalHref}
              className="group flex flex-col justify-between rounded-[22px] bg-[#E4F1E7] p-4 transition-transform hover:-translate-y-0.5 active:scale-[0.98] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#214C38]">
                  <UserPlus className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-[#214C38] transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="mt-4">
                <h2 className="text-[15px] font-bold text-[#232B26] sm:text-base">
                  {user ? tr('My Nurse Portal', 'मेरा पोर्टल') : tr('Join Free', 'निःशुल्क जुड़ें')}
                </h2>
                <p className="mt-1 text-[13px] leading-snug text-[#4C5A52]">
                  {user ? tr('Check status & duties', 'स्टेटस और ड्यूटी देखें') : tr('2-minute mobile OTP', '2 मिनट में OTP साइन-अप')}
                </p>
              </div>
            </Link>

            <Link
              href="/documents-required"
              className="group flex flex-col justify-between rounded-[22px] bg-[#F5EBE2] p-4 transition-transform hover:-translate-y-0.5 active:scale-[0.98] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#9A4D33]">
                  <FileText className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-[#9A4D33] transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="mt-4">
                <h2 className="text-[15px] font-bold text-[#232B26] sm:text-base">
                  {tr('2 Basic Docs', '2 ज़रूरी दस्तावेज़')}
                </h2>
                <p className="mt-1 text-[13px] leading-snug text-[#4C5A52]">
                  {tr('Only Photo ID & Address', 'केवल फोटो आईडी और पता')}
                </p>
              </div>
            </Link>

            <Link
              href="/how-it-works"
              className="group flex flex-col justify-between rounded-[22px] bg-[#F3EFE6] p-4 transition-transform hover:-translate-y-0.5 active:scale-[0.98] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#214C38]">
                  <Compass className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-[#214C38] transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="mt-4">
                <h2 className="text-[15px] font-bold text-[#232B26] sm:text-base">
                  {tr('How It Works', 'आसान प्रक्रिया')}
                </h2>
                <p className="mt-1 text-[13px] leading-snug text-[#4C5A52]">
                  {tr('5 calm, clear steps', '5 सरल और स्पष्ट चरण')}
                </p>
              </div>
            </Link>

            <Link
              href={user ? '/nurse/verified-badge' : '/login'}
              className="group flex flex-col justify-between rounded-[22px] bg-[#F5E9EC] p-4 transition-transform hover:-translate-y-0.5 active:scale-[0.98] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#8B3B52]">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-[#8B3B52] transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="mt-4">
                <h2 className="text-[15px] font-bold text-[#232B26] sm:text-base">
                  {tr('Get Verified', 'वेरिफाइड बनें')}
                </h2>
                <p className="mt-1 text-[13px] leading-snug text-[#4C5A52]">
                  {tr('Optional badge for trust', 'परिवारों के भरोसे के लिए')}
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. INTERACTIVE 30-SECOND NURSE FIT FINDER (Hertility Signature Quiz)
      ===================================================================== */}
      <section id="nurse-fit-finder" className="bg-[#F4EFE6] py-14 sm:py-18">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-[#C96B4B]">
              {tr('Interactive Nurse Fit Check', 'इंटरैक्टिव नर्स फिट जांच')}
            </p>
            <h2 className="mt-2 font-editorial text-3xl font-semibold text-[#232B26] sm:text-4xl [text-wrap:balance]">
              {tr('See how quickly you can start working', 'जानें आप कितनी जल्दी काम शुरू कर सकती हैं')}
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-[#4C5A52]">
              {tr(
                'Answer 3 quick taps below — no sign-up needed. We will show your best home-care path right away.',
                'नीचे 3 आसान सवालों पर टैप करें — बिना लॉगिन के तुरंत अपना उपयुक्त होम-केयर रास्ता देखें।'
              )}
            </p>
          </div>

          <div className="mt-8 rounded-[28px] border border-[#E4DED3] bg-white p-5 sm:p-8 lg:p-10">
            {/* Step Progress Header */}
            <div className="flex items-center justify-between gap-4 border-b border-[#EFEAE0] pb-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#214C38]">
                <span className="font-mono tabular-nums">
                  {quizStep < 3 ? `0${quizStep + 1} / 03` : tr('Ready', 'तैयार')}
                </span>
                <span aria-hidden="true" className="text-[#C6BFB3]">·</span>
                <span className="text-[#4C5A52]">
                  {quizStep === 0 && tr('Care Preference', 'देखभाल श्रेणी')}
                  {quizStep === 1 && tr('Shift & Duration', 'शिफ्ट और अवधि')}
                  {quizStep === 2 && tr('Documents Ready', 'उपलब्ध दस्तावेज़')}
                  {quizStep === 3 && tr('Your Personalised Path', 'आपका व्यक्तिगत सुझाव')}
                </span>
              </div>

              {quizStep > 0 && (
                <button
                  type="button"
                  onClick={() => setQuizStep((prev) => (prev > 0 ? ((prev - 1) as 0 | 1 | 2) : 0))}
                  className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#4C5A52] hover:text-[#214C38] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {tr('Back', 'पीछे')}
                </button>
              )}
            </div>

            {/* Smooth Progress Track */}
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#F3EDE4]">
              <motion.div
                className="h-full rounded-full bg-[#214C38]"
                animate={{ width: `${((quizStep + 1) / 4) * 100}%` }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>

            {/* Step 1: Care Area */}
            {quizStep === 0 && (
              <motion.div
                key="quiz-step-0"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="mt-6"
              >
                <h3 className="font-editorial text-xl font-semibold text-[#232B26] sm:text-2xl">
                  {tr('1. Which type of home care do you enjoy most?', '1. आप किस तरह की होम देखभाल पसंद करती हैं?')}
                </h3>
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {careOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = selectedCare === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedCare(opt.id);
                          setQuizStep(1);
                        }}
                        className={`flex min-h-[72px] items-start gap-3.5 rounded-2xl border p-4 text-left transition-all cursor-pointer active:scale-[0.99] ${
                          active
                            ? 'border-[#214C38] bg-[#E4F1E7]/60'
                            : 'border-[#E6E0D6] bg-[#FBF9F5] hover:border-[#214C38]/50 hover:bg-white'
                        }`}
                      >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#214C38] border border-[#E6E0D6]">
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] font-bold text-[#232B26]">{opt.label}</p>
                          <p className="mt-0.5 text-[13px] leading-snug text-[#4C5A52]">{opt.hint}</p>
                        </div>
                        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#8B968F]" />
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* Step 2: Shift Duration */}
            {quizStep === 1 && (
              <motion.div
                key="quiz-step-1"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="mt-6"
              >
                <h3 className="font-editorial text-xl font-semibold text-[#232B26] sm:text-2xl">
                  {tr('2. Which shift style fits your routine?', '2. कौन-सी शिफ्ट आपके समय के अनुकूल है?')}
                </h3>
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {shiftOptions.map((opt) => {
                    const active = selectedShift === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedShift(opt.id);
                          setQuizStep(2);
                        }}
                        className={`flex min-h-[72px] items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer active:scale-[0.99] ${
                          active
                            ? 'border-[#214C38] bg-[#E4F1E7]/60'
                            : 'border-[#E6E0D6] bg-[#FBF9F5] hover:border-[#214C38]/50 hover:bg-white'
                        }`}
                      >
                        <div>
                          <p className="text-[15px] font-bold text-[#232B26]">{opt.label}</p>
                          <p className="mt-0.5 text-[13px] leading-snug text-[#4C5A52]">{opt.hint}</p>
                        </div>
                        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#8B968F]" />
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* Step 3: Documents */}
            {quizStep === 2 && (
              <motion.div
                key="quiz-step-2"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="mt-6"
              >
                <h3 className="font-editorial text-xl font-semibold text-[#232B26] sm:text-2xl">
                  {tr('3. Which documents do you have ready today?', '3. आज आपके पास कौन से दस्तावेज़ तैयार हैं?')}
                </h3>
                <div className="mt-5 space-y-3">
                  {docOptions.map((opt) => {
                    const active = selectedDocs === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedDocs(opt.id);
                          setQuizStep(3);
                        }}
                        className={`flex min-h-[68px] w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer active:scale-[0.99] ${
                          active
                            ? 'border-[#214C38] bg-[#E4F1E7]/60'
                            : 'border-[#E6E0D6] bg-[#FBF9F5] hover:border-[#214C38]/50 hover:bg-white'
                        }`}
                      >
                        <div>
                          <p className="text-[15px] font-bold text-[#232B26]">{opt.label}</p>
                          <p className="mt-0.5 text-[13px] leading-snug text-[#4C5A52]">{opt.hint}</p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#8B968F]" />
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* Step 4: Instant Personalised Result */}
            {quizStep === 3 && (
              <motion.div
                key="quiz-step-3"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="mt-6 space-y-5"
              >
                <div className="rounded-2xl bg-[#E4F1E7] p-5 sm:p-6">
                  <p className="text-sm font-bold text-[#214C38]">
                    {tr('Good news — you are ready to register today', 'अच्छी खबर — आप आज ही पंजीकरण शुरू कर सकती हैं')}
                  </p>
                  <h3 className="mt-1.5 font-editorial text-2xl font-semibold text-[#232B26]">
                    {chosenCareObj.label} · {chosenShiftObj.label}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#38473F]">
                    {selectedDocs === 'basic'
                      ? tr(
                          'With Photo ID & Address Proof, you can complete registration right now and qualify for verified everyday care opportunities. You can upload nursing certificates anytime later.',
                          'फोटो आईडी और पते के प्रमाण के साथ आप अभी पंजीकरण पूरा कर सकती हैं। आप नर्सिंग प्रमाण-पत्र बाद में भी जोड़ सकती हैं।'
                        )
                      : tr(
                          'Your credentials will help our clinical review team match you faster with skilled recovery and specialised home-care duties in your city.',
                          'आपके नर्सिंग दस्तावेज़ हमारी क्लिनिकल टीम को आपके शहर में बेहतर और विशेष होम-केयर अवसरों से जोड़ने में मदद करेंगे।'
                        )}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#CBE0D0] pt-4 text-[13px] font-semibold text-[#214C38]">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="h-4 w-4" />
                      {tr('Free 2-minute OTP signup', 'निःशुल्क 2-मिनट OTP साइन-अप')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="h-4 w-4" />
                      {chosenDocsObj.label}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="h-4 w-4" />
                      {tr('Meet family before accepting', 'स्वीकार करने से पहले इंटरव्यू')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <Link
                    href={portalHref}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#214C38] px-7 text-[15px] font-bold text-white transition-colors hover:bg-[#193A2B]"
                  >
                    {user ? tr('Go to My Nurse Dashboard', 'मेरे नर्स डैशबोर्ड पर जाएं') : tr('Start Free Nurse Profile', 'निःशुल्क नर्स प्रोफ़ाइल बनाएं')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => setQuizStep(0)}
                    className="inline-flex h-11 items-center justify-center gap-1.5 text-sm font-semibold text-[#4C5A52] hover:text-[#214C38] cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {tr('Check another preference', 'दूसरी पसंद जांचें')}
                  </button>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. EDITORIAL STEP-BY-STEP JOURNEY (Interactive Chapters)
      ===================================================================== */}
      <section className="bg-[#FBF9F5] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#C96B4B]">
                {tr('How It Works', 'कैसे काम करता है')}
              </p>
              <h2 className="mt-2 font-editorial text-3xl font-semibold text-[#232B26] sm:text-4xl [text-wrap:balance]">
                {tr('Four calm steps from sign-up to home care', 'पंजीकरण से पहली होम ड्यूटी तक 4 सरल चरण')}
              </h2>
            </div>
            <Link
              href="/how-it-works"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#214C38] underline-offset-4 hover:underline"
            >
              {tr('Open interactive walkthrough', 'इंटरैक्टिव प्रक्रिया देखें')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Interactive Step Tabs (Scrollable on Mobile, 4-Col Row on Desktop) */}
          <div className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-4 md:px-0">
            {journeySteps.map((step, idx) => {
              const active = activeStepIdx === idx;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => setActiveStepIdx(idx)}
                  className={`flex min-h-[54px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-2xl border px-4 py-3 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#214C38] bg-[#214C38] text-white'
                      : 'border-[#E6E0D6] bg-white text-[#232B26] hover:border-[#214C38]/40'
                  }`}
                >
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      active ? 'text-[#B8DAC0]' : 'text-[#C96B4B]'
                    }`}
                  >
                    {step.num}.
                  </span>
                  <span className="text-sm font-bold">{step.shortTab}</span>
                </button>
              );
            })}
          </div>

          {/* Active Editorial Chapter Split */}
          <motion.div
            key={activeJourney.num}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="mt-6 grid grid-cols-1 items-stretch gap-6 rounded-[28px] border border-[#E6E0D6] bg-white p-5 sm:p-8 lg:grid-cols-12 lg:gap-10"
          >
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <p className="font-mono text-xs font-bold text-[#C96B4B] tabular-nums">
                  {tr(`Step ${activeJourney.num}`, `चरण ${activeJourney.num}`)}
                </p>
                <h3 className="mt-2 font-editorial text-2xl font-semibold text-[#232B26] sm:text-3xl [text-wrap:balance]">
                  {activeJourney.heading}
                </h3>
                <p className="mt-3 text-[15px] leading-[1.65] text-[#4C5A52]">
                  {activeJourney.summary}
                </p>

                <ul className="mt-5 space-y-3 border-t border-[#F0EAE0] pt-5">
                  {activeJourney.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-3 text-[15px] leading-snug text-[#232B26]">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#214C38]" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7">
                <Link
                  href={activeJourney.href}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#214C38] px-6 text-sm font-bold text-white transition-colors hover:bg-[#193A2B]"
                >
                  {activeJourney.cta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="overflow-hidden rounded-[20px] bg-[#F3EDE4] lg:col-span-6">
              <EditorialPhoto
                src={activeJourney.image}
                alt={activeJourney.alt}
                className="h-[240px] w-full object-cover sm:h-[320px] lg:h-full lg:min-h-[340px]"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* =====================================================================
          4. INTERACTIVE CARE SPECIALTIES EXPLORER (Clean, Readable, Scannable)
      ===================================================================== */}
      <section id="specialties" className="border-y border-[#E8E2D7] bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#C96B4B]">
                {tr('Care Specialties', 'देखभाल श्रेणियां')}
              </p>
              <h2 className="mt-2 font-editorial text-3xl font-semibold text-[#232B26] sm:text-4xl [text-wrap:balance]">
                {tr('Choose care work that matches your skills', 'अपने कौशल के अनुसार देखभाल कार्य चुनें')}
              </h2>
            </div>
            <Link
              href="/homecare-services"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#214C38] underline-offset-4 hover:underline"
            >
              {tr('View all 10 care services', 'सभी 10 देखभाल सेवाएं देखें')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Interactive Specialty Selector Buttons */}
          <div className="no-scrollbar -mx-4 mt-7 flex gap-2.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-5 lg:px-0">
            {specialties.map((item) => {
              const Icon = item.icon;
              const active = activeSpecialtyId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSpecialtyId(item.id)}
                  className={`flex min-w-[155px] shrink-0 flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer lg:min-w-0 ${
                    active
                      ? `border-[#214C38] ${item.tint}`
                      : 'border-[#EAE4DA] bg-[#FBF9F5] hover:border-[#C6BFB3]'
                  }`}
                >
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.iconTint}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="mt-3.5">
                    <p className="text-[15px] font-bold text-[#232B26]">{item.title}</p>
                    <p className="mt-0.5 text-xs text-[#4C5A52]">{item.short}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Specialty Plain-Language Detail Panel */}
          <motion.div
            key={activeSpecialty.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className={`mt-6 rounded-[26px] ${activeSpecialty.tint} p-6 sm:p-8`}
          >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <h3 className="font-editorial text-2xl font-semibold text-[#232B26]">
                  {activeSpecialty.title}
                </h3>
                <p className="mt-1.5 text-sm font-semibold text-[#214C38]">
                  {activeSpecialty.shiftRange}
                </p>

                <ul className="mt-4 space-y-2.5">
                  {activeSpecialty.tasks.map((t) => (
                    <li key={t} className="flex items-start gap-2.5 text-[15px] leading-snug text-[#232B26]">
                      <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#214C38]" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col justify-between rounded-2xl bg-white p-5 lg:col-span-5">
                <div>
                  <p className="text-xs font-bold text-[#C96B4B]">
                    {tr('Eligibility & Documents', 'पात्रता और दस्तावेज़')}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4C5A52]">
                    {activeSpecialty.docNote}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Link
                    href={portalHref}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#214C38] px-5 text-sm font-bold text-white hover:bg-[#193A2B]"
                  >
                    {user ? tr('Browse Duties', 'ड्यूटी देखें') : tr('Apply as a Nurse', 'नर्स के रूप में जुड़ें')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/homecare-services#care-enquiry"
                    className="inline-flex h-11 items-center text-sm font-semibold text-[#214C38] underline-offset-4 hover:underline"
                  >
                    {tr('Need this care for family?', 'परिवार के लिए चाहिए?')}
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Compact Flexible Shift Rhythm Strip */}
          <div className="mt-8 grid grid-cols-1 gap-4 border-t border-[#EFEAE0] pt-8 sm:grid-cols-3">
            {[
              {
                icon: Clock,
                title: tr('2 to 3 Days', '2 से 3 दिन'),
                desc: tr('Short relief shifts when families need quick support.', 'जब परिवार को कुछ दिनों की त्वरित मदद चाहिए।'),
              },
              {
                icon: CalendarClock,
                title: tr('1 Week to 1 Month', '1 सप्ताह से 1 महीना'),
                desc: tr('Structured hospital discharge & recovery care plans.', 'अस्पताल से छुट्टी के बाद सुरक्षित रिकवरी केयर।'),
              },
              {
                icon: Handshake,
                title: tr('Long-Term · Up to 1 Year', 'लंबी अवधि · 1 साल तक'),
                desc: tr('Steady monthly home assignments with ongoing Admin support.', 'एडमिन सहयोग के साथ स्थिर मासिक असाइनमेंट।'),
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F4EFE6] text-[#214C38]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[15px] font-bold text-[#232B26]">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-[#4C5A52]">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. INTERACTIVE NURSE FAQ ACCORDION (Clear, Reassuring Answers)
      ===================================================================== */}
      <section className="bg-[#FBF9F5] py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-sm font-semibold text-[#C96B4B]">
              {tr('Common Questions', 'सामान्य प्रश्न')}
            </p>
            <h2 className="mt-2 font-editorial text-3xl font-semibold text-[#232B26] sm:text-4xl [text-wrap:balance]">
              {tr('Clear answers for nurses, with zero fine print', 'नर्सों के लिए सीधे और स्पष्ट जवाब')}
            </h2>
          </div>

          <div className="mt-8 divide-y divide-[#E4DED3] rounded-[24px] border border-[#E6E0D6] bg-white px-5 sm:px-7">
            {faqs.map((item, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={item.q} className="py-4 sm:py-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    aria-expanded={open}
                    className="flex min-h-[44px] w-full items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-[15px] font-bold leading-snug text-[#232B26] sm:text-base">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#214C38] transition-transform duration-200 ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className="mt-2.5 pr-8 text-[15px] leading-[1.65] text-[#4C5A52]"
                    >
                      {item.a}
                    </motion.p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. WARM FOREST GREEN FAMILY & MAIN WEBSITE BAND (marutidreamkits.com)
      ===================================================================== */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
        <div className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[30px] bg-[#214C38] p-6 text-white sm:p-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <p className="text-sm font-semibold text-[#B8DAC0]">
              {tr('For Families · marutidreamkits.com', 'परिवारों के लिए · marutidreamkits.com')}
            </p>
            <h2 className="font-editorial text-3xl font-semibold leading-tight text-white sm:text-4xl [text-wrap:balance]">
              {tr('Looking for a verified nurse for your loved one?', 'क्या आप अपने परिवार के लिए सत्यापित नर्स खोज रहे हैं?')}
            </h2>
            <p className="max-w-xl text-[15px] leading-[1.65] text-[#E4F1E7]">
              {tr(
                'Submit a confidential care enquiry here or visit our main Maruti Dreamkits website to explore home nursing, elderly care, and recovery support across India.',
                'यहाँ गोपनीय देखभाल अनुरोध भेजें या हमारी मुख्य वेबसाइट marutidreamkits.com पर जाकर घर के लिए विश्वसनीय नर्स बुक करें।'
              )}
            </p>
            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href="https://marutidreamkits.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-[#214C38] transition-colors hover:bg-[#F4EFE6]"
              >
                {tr('Visit marutidreamkits.com', 'marutidreamkits.com पर जाएं')}
                <ExternalLink className="h-4 w-4" />
              </a>
              <Link
                href="/homecare-services#care-enquiry"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/35 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                {tr('Submit Confidential Care Enquiry', 'गोपनीय देखभाल अनुरोध भेजें')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-[22px] border border-white/15 bg-[#193A2B]">
              <EditorialPhoto
                src={FAMILY_INTRO_IMG}
                alt="Indian family warmly meeting a home-care nurse at home"
                className="aspect-[4/3] w-full object-cover"
              />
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
      desc: tr('Sign up free with your name, email, and 10-digit mobile number.', 'अपने नाम, ईमेल और 10-अंकों के मोबाइल नंबर से निःशुल्क जुड़ें।'),
    },
    {
      num: '02',
      title: tr('Add Profile & Care Skills', 'प्रोफ़ाइल और देखभाल कौशल'),
      desc: tr('Share your experience, nursing qualifications, city, and preferred shifts.', 'अपना अनुभव, नर्सिंग योग्यता, शहर और पसंदीदा शिफ्ट चुनें।'),
    },
    {
      num: '03',
      title: tr('Upload 2 Basic Documents', '2 ज़रूरी दस्तावेज़ अपलोड करें'),
      desc: tr('Photo ID & Address Proof are mandatory; nursing and police copies are good to have.', 'पहचान और पता अनिवार्य हैं; नर्सिंग व पुलिस प्रमाण-पत्र वैकल्पिक हैं।'),
    },
    {
      num: '04',
      title: tr('Quick Safety Check & Consent', 'सुरक्षा जांच और सहमति'),
      desc: tr('Answer 10 practical home-care questions and submit residential consent.', '10 आसान होम-केयर सवालों के जवाब दें और सहमति सबमिट करें।'),
    },
    {
      num: '05',
      title: tr('Meet Families & Start Duties', 'परिवार से मिलें और ड्यूटी शुरू करें'),
      desc: tr('Our Admin team arranges guided family interviews for 2-day, weekly, or 1-year care.', 'हमारी टीम 2 दिन, साप्ताहिक या 1 साल की बुकिंग के लिए इंटरव्यू तय करती है।'),
    },
  ];

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#C96B4B]">
            {tr('Step-by-Step Guide', 'सरल प्रक्रिया')}
          </p>
          <h1 className="mt-2 font-editorial text-3xl font-semibold text-[#232B26] sm:text-4xl [text-wrap:balance]">
            {tr('How Maruti Dreamkits works for nurses', 'नर्सों के लिए मारुति ड्रीमकिट्स कैसे काम करता है')}
          </h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-[#4C5A52]">
            {tr(
              'Five calm, transparent steps from mobile sign-up to guided family interviews.',
              'मोबाइल साइन-अप से परिवार के साथ इंटरव्यू तक 5 आसान और पारदर्शी चरण।'
            )}
          </p>
        </div>

        {/* Animated Interactive Infographic */}
        <VerificationInfographic />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {steps.map((s) => (
            <SurfaceCard key={s.num} className="rounded-[22px] border-[#E6E0D6] p-5 sm:p-6">
              <span className="font-mono text-xs font-bold text-[#C96B4B] tabular-nums">
                {tr(`Step ${s.num}`, `चरण ${s.num}`)}
              </span>
              <h2 className="mt-1.5 text-base font-bold text-[#232B26]">{s.title}</h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-[#4C5A52]">{s.desc}</p>
            </SurfaceCard>
          ))}
        </div>

        <div className="flex flex-col items-start justify-between gap-4 rounded-[24px] bg-[#E4F1E7] p-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-editorial text-xl font-semibold text-[#232B26]">
              {tr('Ready to create your free nurse profile?', 'अपनी निःशुल्क नर्स प्रोफ़ाइल बनाने के लिए तैयार हैं?')}
            </h3>
            <p className="mt-1 text-sm text-[#38473F]">
              {tr('Save your draft anytime and complete verification at your own pace.', 'किसी भी समय ड्राफ्ट सेव करें और अपनी सुविधा से पूरा करें।')}
            </p>
          </div>
          <Link
            href="/register"
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-[#214C38] px-6 text-sm font-bold text-white hover:bg-[#193A2B]"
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
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#C96B4B]">
            {tr('Verification Checklist', 'सत्यापन सूची')}
          </p>
          <h1 className="mt-2 font-editorial text-3xl font-semibold text-[#232B26] sm:text-4xl [text-wrap:balance]">
            {tr('Documents Checklist', 'दस्तावेज़ों की सूची')}
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4C5A52]">
            {tr(
              'Only Photo ID & Address Proof are mandatory to begin. Nursing certificates and police clearance are optional (good to have).',
              'शुरू करने के लिए केवल फोटो पहचान पत्र और पते का प्रमाण अनिवार्य है। नर्सिंग और पुलिस दस्तावेज़ वैकल्पिक (होना बेहतर) हैं।'
            )}
          </p>
        </div>

        <div className="space-y-3">
          {docs.map((doc) => (
            <SurfaceCard
              key={doc.key}
              className="flex flex-col justify-between gap-3 rounded-[20px] border-[#E6E0D6] p-4 sm:flex-row sm:items-center sm:p-5"
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    doc.required ? 'bg-[#E4F1E7] text-[#214C38]' : 'bg-[#F4EFE6] text-[#5A665F]'
                  }`}
                >
                  <ClipboardCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-[15px] font-bold text-[#232B26]">{doc.label}</h2>
                  <p className="mt-0.5 text-sm text-[#4C5A52]">{doc.subtitle}</p>
                </div>
              </div>

              <span
                className={`w-fit shrink-0 text-xs font-bold ${
                  doc.required ? 'text-[#214C38]' : 'text-[#9A4D33]'
                }`}
              >
                {doc.required
                  ? tr('Mandatory', 'अनिवार्य')
                  : tr('Optional · Good to have', 'वैकल्पिक · होना बेहतर')}
              </span>
            </SurfaceCard>
          ))}
        </div>

        <div className="flex flex-col items-start justify-between gap-4 rounded-[22px] border border-[#E6E0D6] bg-white p-5 sm:flex-row sm:items-center">
          <p className="text-sm text-[#4C5A52]">
            {tr(
              'Your uploaded files stay private and are used only for Maruti Dreamkits verification.',
              'आपके अपलोड किए गए दस्तावेज़ गोपनीय रहते हैं और केवल सत्यापन के लिए उपयोग होते हैं।'
            )}
          </p>
          <Link
            href="/register"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[#214C38] px-6 text-sm font-bold text-white hover:bg-[#193A2B]"
          >
            {tr('Start Registration', 'पंजीकरण शुरू करें')}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
