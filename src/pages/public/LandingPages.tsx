import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  Activity,
  ArrowRight,
  Baby,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Handshake,
  HeartPulse,
  Home,
  Search,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { SurfaceCard } from '@/components/ui-kit';
import { VerificationInfographic } from '@/components/VerificationInfographic';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';

export function WelcomePage() {
  const { user } = useAuth();
  const { tr } = useLanguage();
  const [heroSlide, setHeroSlide] = useState(0);
  const [desktopTab, setDesktopTab] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const portalHref = user ? (user.role === 'admin' ? '/admin/dashboard' : '/nurse/dashboard') : '/register';

  const mobileSlides = [
    {
      id: 'join',
      title: tr('Join Free.\nCare Locally.', 'निःशुल्क जुड़ें।\nअपने शहर में काम।'),
      subtitle: tr('2-day to 1-year home bookings', '2 दिन से 1 साल की बुकिंग'),
      cta: user ? tr('Open Portal', 'पोर्टल खोलें') : tr('Register Free', 'निःशुल्क जुड़ें'),
      href: portalHref,
      external: false,
      image: '/src/assets/images/natural_nurse_portrait_1795998701878.jpg',
      alt: 'Indian home-care nurse smiling warmly with an elderly woman',
      accentBg: 'bg-[#EEF7EA]',
    },
    {
      id: 'interview',
      title: tr('Guided Family\nInterviews', 'परिवार के साथ\nइंटरव्यू सत्र'),
      subtitle: tr('Meet families before you accept', 'बुकिंग से पहले परिवार से मिलें'),
      cta: tr('How It Works', 'प्रक्रिया देखें'),
      href: '/how-it-works',
      external: false,
      image: '/src/assets/images/natural_family_care_1795998703388.jpg',
      alt: 'Indian nurse talking warmly with a family during an introduction session',
      accentBg: 'bg-[#EDF4FF]',
    },
    {
      id: 'verify',
      title: tr('Get Verified\nWith Us', 'मारुति ड्रीमकिट्स\nसे वेरिफाइड बनें'),
      subtitle: tr('Stand out to trusted Indian families', 'परिवारों के बीच अलग पहचान बनाएं'),
      cta: user ? tr('Get Verified', 'वेरिफाइड बनें') : tr('Start Profile', 'प्रोफ़ाइल बनाएं'),
      href: user ? '/nurse/verified-badge' : '/register',
      external: false,
      image: '/src/assets/images/natural_nurse_flexibility_1795998702901.jpg',
      alt: 'Indian nurses checking home care schedules on smartphone',
      accentBg: 'bg-[#E6F7F5]',
    },
  ];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroSlide((prev) => (prev + 1) % 3);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  const careCategories = [
    {
      id: 'elderly',
      title: tr('Elderly Care', 'बुजुर्ग देखभाल'),
      tag: tr('Daily support', 'दैनिक देखभाल'),
      bg: 'bg-[#FFF7DC]',
      iconBg: 'bg-[#FDE68A]/70 text-[#92400E]',
      icon: HeartPulse,
    },
    {
      id: 'post-op',
      title: tr('Post-Surgery', 'सर्जरी के बाद'),
      tag: tr('Recovery', 'रिकवरी केयर'),
      bg: 'bg-[#FCEEF4]',
      iconBg: 'bg-[#FBCFE8]/70 text-[#9D174D]',
      icon: Activity,
    },
    {
      id: 'mother-baby',
      title: tr('Mother & Baby', 'माँ और शिशु'),
      tag: tr('Newborn care', 'नवजात देखभाल'),
      bg: 'bg-[#F2EEFF]',
      iconBg: 'bg-[#DDD6FE]/70 text-[#5B21B6]',
      icon: Baby,
    },
    {
      id: 'icu',
      title: tr('ICU at Home', 'होम ICU केयर'),
      tag: tr('Skilled care', 'विशेष देखभाल'),
      bg: 'bg-[#E6F6FA]',
      iconBg: 'bg-[#BAE6FD]/70 text-[#075985]',
      icon: Stethoscope,
    },
    {
      id: 'bedridden',
      title: tr('Long-Term Care', 'लंबी देखभाल'),
      tag: tr('Full-time', 'फुल-टाइम'),
      bg: 'bg-[#EAF7EE]',
      iconBg: 'bg-[#BBF7D0]/70 text-[#166534]',
      icon: Home,
    },
  ];

  const filteredCategories = searchQuery.trim()
    ? careCategories.filter(
        (c) =>
          c.title.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
          c.tag.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : careCategories;

  const desktopWorkflowTabs = [
    {
      id: 'signup',
      tab: tr('01. Quick Sign-Up', '01. तेज़ पंजीकरण'),
      heading: tr('Join free in 2 minutes with mobile OTP', 'मोबाइल OTP से 2 मिनट में निःशुल्क जुड़ें'),
      points: [
        tr('Add your skills, Nursing Credentials & city', 'अपना अनुभव, नर्सिंग क्रेडेंशियल और शहर जोड़ें'),
        tr('Save progress anytime and finish at your pace', 'किसी भी समय ड्राफ्ट सेव करें'),
        tr('Zero registration fee for nurses', 'नर्सों के लिए पंजीकरण पूरी तरह निःशुल्क'),
      ],
      cta: user ? tr('Open My Profile', 'मेरी प्रोफ़ाइल खोलें') : tr('Register Free', 'निःशुल्क जुड़ें'),
      href: user ? '/nurse/profile' : '/register',
      image: '/src/assets/images/natural_nurse_flexibility_1795998702901.jpg',
      alt: 'Two Indian nurses registering and checking care duties on mobile',
    },
    {
      id: 'docs',
      tab: tr('02. Simple Docs', '02. आसान दस्तावेज़'),
      heading: tr('Only Photo ID & Address Proof are mandatory', 'केवल फोटो आईडी और पते का प्रमाण अनिवार्य'),
      points: [
        tr('Upload Government Photo ID & Current Address Proof', 'सरकारी फोटो आईडी और वर्तमान पते का प्रमाण अपलोड करें'),
        tr('Nursing Qualification & Council certificates are good to have', 'नर्सिंग और काउंसिल प्रमाण-पत्र होना बेहतर (अनिवार्य नहीं)'),
        tr('Police clearance document is also good to have', 'पुलिस सत्यापन प्रमाण-पत्र भी वैकल्पिक है'),
      ],
      cta: tr('View Document Checklist', 'दस्तावेज़ सूची देखें'),
      href: '/documents-required',
      image: '/src/assets/images/natural_nurse_portrait_1795998701878.jpg',
      alt: 'Indian home-care nurse smiling warmly with senior patient',
    },
    {
      id: 'interview',
      tab: tr('03. Family Interview', '03. परिवार इंटरव्यू'),
      heading: tr('Matched by preference, confirmed by interview', 'पसंद के अनुसार मैच, इंटरव्यू के बाद बुकिंग'),
      points: [
        tr('Families search nurses based on care preference', 'परिवार अपनी ज़रूरत के हिसाब से नर्स चुनते हैं'),
        tr('We arrange an intro session between you and the family', 'हम परिवार के साथ आपका इंटरव्यू सत्र तय करते हैं'),
        tr('Accept bookings for 2 days, 1 week, or 1 year', '2 दिन, 1 सप्ताह या 1 साल की बुकिंग चुनें'),
      ],
      cta: tr('See Animated Walkthrough', 'एनिमेटेड प्रक्रिया देखें'),
      href: '/how-it-works',
      image: '/src/assets/images/natural_family_care_1795998703388.jpg',
      alt: 'Indian nurse meeting an Indian family for a home care introduction',
    },
    {
      id: 'verify',
      tab: tr('04. Get Verified', '04. वेरिफाइड बनें'),
      heading: tr('Get Verified with Maruti Dreamkits', 'मारुति ड्रीमकिट्स से वेरिफाइड बनें'),
      points: [
        tr('Sign in to complete your profile & review status', 'साइन इन करके अपनी प्रोफ़ाइल और स्टेटस देखें'),
        tr('Build instant trust with families booking home care', 'परिवारों का भरोसा जीतें और बेहतर बुकिंग पाएं'),
        tr('Unlock verification options directly inside your dashboard', 'डैशबोर्ड के अंदर से वेरिफिकेशन पूरा करें'),
      ],
      cta: user ? tr('Go to Dashboard', 'डैशबोर्ड पर जाएं') : tr('Sign In or Join', 'साइन इन / जुड़ें'),
      href: user ? '/nurse/dashboard' : '/login',
      image: '/src/assets/images/natural_nurse_portrait_1795998701878.jpg',
      alt: 'Trusted Indian home nurse caring for elderly patient at home',
    },
  ];

  const activeDesktopTab = desktopWorkflowTabs[desktopTab];
  const currentSlide = mobileSlides[heroSlide];

  return (
    <PublicShell>
      {/* =====================================================================
          MOBILE VIEW (Onsurity + PharmEasy Thumb-First App Experience)
      ===================================================================== */}
      <div className="space-y-6 bg-[#F8FAFC] px-4 pt-3 pb-6 md:hidden">
        {/* 1. Compact Search Bar (Onsurity & PharmEasy style) */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr("Search 'Elderly Care', 'ICU', 'Surgery'...", "'बुजुर्ग', 'ICU', 'सर्जरी' खोजें...")}
            className="h-12 w-full rounded-full border border-slate-200 bg-white pr-10 pl-11 text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#145DA0] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-3 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-slate-500"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* 2. Onsurity-Style Swipeable Hero Promo Card + Indicator Dots */}
        <div>
          <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
            <div className="grid grid-cols-12 items-stretch">
              <div className={`relative col-span-5 ${currentSlide.accentBg}`}>
                <img
                  src={currentSlide.image}
                  alt={currentSlide.alt}
                  referrerPolicy="no-referrer"
                  className="h-full min-h-[168px] w-full object-cover"
                />
              </div>
              <div className="col-span-7 flex flex-col justify-between p-4">
                <div>
                  <h1 className="whitespace-pre-line font-display text-lg font-extrabold leading-snug text-[#172B4D]">
                    {currentSlide.title}
                  </h1>
                  <p className="mt-1 text-xs font-medium text-[#4A5D75]">{currentSlide.subtitle}</p>
                </div>
                <div className="mt-3">
                  <Link
                    href={currentSlide.href}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#145DA0] px-4 text-xs font-bold text-white active:scale-95"
                  >
                    {currentSlide.cta}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Carousel Dots */}
          <div className="mt-3 flex items-center justify-center gap-1.5">
            {mobileSlides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setHeroSlide(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === heroSlide ? 'w-6 bg-[#145DA0]' : 'w-2 bg-slate-300'
                }`}
              />
            ))}
          </div>
        </div>

        {/* 3. Onsurity-Style 2x2 Soft Pastel Bento Action Cards (Big Thumb Targets) */}
        <div className="grid grid-cols-2 gap-3.5">
          {/* Card 1: Sky Blue */}
          <Link
            href={portalHref}
            className="flex min-h-[146px] flex-col justify-between rounded-3xl bg-[#EDF4FF] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[#172B4D]">
                  {user ? tr('My Portal', 'मेरा पोर्टल') : tr('Join Free', 'निःशुल्क जुड़ें')}
                </h2>
                <p className="mt-0.5 text-xs text-[#4A5D75]">
                  {user ? tr('Track status', 'स्टेटस देखें') : tr('2-min OTP signup', '2 मिनट पंजीकरण')}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DCEBFF] text-[#145DA0]">
                <UserPlus className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-4 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#145DA0] shadow-xs">
              {user ? tr('Open', 'खोलें') : tr('Register', 'जुड़ें')}
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </Link>

          {/* Card 2: Soft Sage */}
          <Link
            href="/how-it-works"
            className="flex min-h-[146px] flex-col justify-between rounded-3xl bg-[#EEF7EA] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[#172B4D]">
                  {tr('How It Works', 'कैसे जुड़ें')}
                </h2>
                <p className="mt-0.5 text-xs text-[#4A5D75]">
                  {tr('5 easy steps', '5 आसान चरण')}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D7EED0] text-[#2F6B2F]">
                <Compass className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-4 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#2F6B2F] shadow-xs">
              {tr('See guide', 'देखें')}
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </Link>

          {/* Card 3: Soft Mint */}
          <Link
            href="/documents-required"
            className="flex min-h-[146px] flex-col justify-between rounded-3xl bg-[#E6F7F5] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[#172B4D]">
                  {tr('Documents', 'दस्तावेज़')}
                </h2>
                <p className="mt-0.5 text-xs text-[#4A5D75]">
                  {tr('Only ID & address', 'केवल ID और पता')}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#CCEFE9] text-[#0F766E]">
                <FileText className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-4 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#0F766E] shadow-xs">
              {tr('Checklist', 'सूची देखें')}
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </Link>

          {/* Card 4: Soft Lavender */}
          <Link
            href={user ? '/nurse/verified-badge' : '/login'}
            className="flex min-h-[146px] flex-col justify-between rounded-3xl bg-[#EEF1FF] p-4 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[#172B4D]">
                  {tr('Get Verified', 'वेरिफाइड बनें')}
                </h2>
                <p className="mt-0.5 text-xs text-[#4A5D75]">
                  {tr('Maruti Dreamkits', 'मारुति ड्रीमकिट्स')}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DCE2FF] text-[#145DA0]">
                <ShieldCheck className="h-5 w-5" />
              </span>
            </div>
            <span className="mt-4 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#145DA0] shadow-xs">
              {user ? tr('Open', 'खोलें') : tr('Sign in', 'साइन इन')}
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>

        {/* 4. PharmEasy-Style Horizontal Care Categories Carousel */}
        <div>
          <div className="mb-3 flex items-center gap-3">
            <span className="text-xs font-bold tracking-wider text-slate-600">
              {tr('CARE SPECIALTIES', 'देखभाल श्रेणियां')}
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          {filteredCategories.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center text-xs text-slate-500">
              {tr('No matching specialty. Tap below to register your skills.', 'कोई श्रेणी नहीं मिली। नीचे टैप करके पंजीकरण करें।')}
            </div>
          ) : (
            <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
              {filteredCategories.map((cat) => {
                const Icon = cat.icon;
                return (
                  <Link
                    key={cat.id}
                    href={portalHref}
                    className={`flex w-[138px] shrink-0 snap-start flex-col justify-between rounded-2xl ${cat.bg} p-3.5 transition-transform active:scale-95`}
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-[#172B4D]">{cat.title}</p>
                      <p className="mt-0.5 text-[11px] font-medium text-[#4A5D75]">{cat.tag}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${cat.iconBg}`}>
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <ArrowRight className="h-4 w-4 text-slate-500" />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. PharmEasy-Style "CARE MADE SIMPLE" 3-Tile Strip */}
        <div>
          <div className="mb-3 flex items-center gap-3">
            <span className="text-xs font-bold tracking-wider text-slate-600">
              {tr('FLEXIBLE BOOKINGS', 'लचीली बुकिंग')}
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              {
                label: tr('2–3 Days', '2–3 दिन'),
                sub: tr('Short shift', 'छोटी शिफ्ट'),
                bg: 'bg-[#FFF9E6]',
                icon: Clock,
              },
              {
                label: tr('1 Week+', '1 सप्ताह+'),
                sub: tr('Recovery', 'रिकवरी'),
                bg: 'bg-[#EBF6FF]',
                icon: CalendarClock,
              },
              {
                label: tr('1 Year', '1 साल'),
                sub: tr('Long-term', 'लंबी अवधि'),
                bg: 'bg-[#E9F9F4]',
                icon: Handshake,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={portalHref}
                  className={`flex flex-col items-center rounded-2xl border border-slate-200/70 ${item.bg} px-2.5 py-3.5 text-center active:scale-95`}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#145DA0] shadow-xs">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="mt-2 font-display text-xs font-bold text-[#172B4D]">{item.label}</span>
                  <span className="text-[11px] text-[#4A5D75]">{item.sub}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* 6. PharmEasy-Style Deep Navy Main Website CTA Banner (marutidreamkits.com) */}
        <div>
          <div className="mb-3 flex items-center gap-3">
            <span className="text-xs font-bold tracking-wider text-slate-600">
              {tr('NEED A HOME NURSE?', 'घर के लिए नर्स चाहिए?')}
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <a
            href="https://marutidreamkits.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="relative flex items-center justify-between overflow-hidden rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#144272] to-[#0E5A6D] p-5 text-white shadow-sm active:scale-[0.99]"
          >
            <div className="relative z-10 max-w-[65%] space-y-1.5">
              <p className="text-[11px] font-semibold text-teal-200">marutidreamkits.com</p>
              <h2 className="font-display text-base font-extrabold leading-snug">
                {tr('Hire a home nurse for your family', 'अपने परिवार के लिए भरोसेमंद नर्स बुक करें')}
              </h2>
              <p className="text-xs text-slate-200">
                {tr('Search, interview & book from 2 days to 1 year.', 'खोजें, इंटरव्यू लें और 2 दिन से 1 साल तक बुक करें।')}
              </p>
            </div>
            <div className="relative z-10 flex flex-col items-end gap-2">
              <img
                src="/src/assets/images/natural_family_care_1795998703388.jpg"
                alt="Maruti Dreamkits home nursing"
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-2xl border-2 border-white/40 object-cover"
              />
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#0F2C59] shadow-sm">
                <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </a>
        </div>

        {/* 7. One Ecosystem. Three Ways to Connect. (Mobile Thumb Cards) */}
        <div>
          <div className="mb-3 flex items-center gap-3">
            <span className="text-xs font-bold tracking-wider text-slate-600">
              {tr('ONE ECOSYSTEM · THREE WAYS', 'एक इकोसिस्टम · तीन रास्ते')}
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
          <div className="space-y-3">
            <Link
              href={portalHref}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 active:scale-[0.99]"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF4FF] text-[#145DA0]">
                  <Stethoscope className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-sm font-bold text-[#172B4D]">
                    {tr('For Nurses & Healthcare Professionals', 'नर्सों और हेल्थकेयर प्रोफेशनल्स के लिए')}
                  </p>
                  <p className="mt-0.5 text-xs text-[#4A5D75]">
                    {tr('Join as a Nurse', 'नर्स के रूप में जुड़ें')}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#145DA0]" />
            </Link>

            <Link
              href="/homecare-services"
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 active:scale-[0.99]"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F5] text-[#0F766E]">
                  <HeartPulse className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-sm font-bold text-[#172B4D]">
                    {tr('For Families & Patients', 'परिवारों और मरीजों के लिए')}
                  </p>
                  <p className="mt-0.5 text-xs text-[#4A5D75]">
                    {tr('Explore Homecare Services', 'होमकेयर सेवाएं देखें')}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#0F766E]" />
            </Link>

            <Link
              href="/dreamcare-os"
              className="flex items-center justify-between rounded-2xl border border-[#172B4D]/15 bg-[#EEF4FB] p-4 active:scale-[0.99]"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#172B4D] text-white">
                  <Building2 className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-sm font-bold text-[#172B4D]">
                    {tr('For Agencies & Healthcare Providers', 'एजेंसियों और हेल्थकेयर प्रदाताओं के लिए')}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#145DA0]">
                    {tr('Explore DreamCare OS', 'DreamCare OS देखें')}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#145DA0]" />
            </Link>
          </div>
        </div>
      </div>

      {/* =====================================================================
          DESKTOP VIEW (WP Remote Inspired Clean SaaS Homepage — Minimal Text)
      ===================================================================== */}
      <div className="hidden md:block">
        {/* 1. WP Remote Style Clean Centered Hero + Interactive Product Frame */}
        <section className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto max-w-7xl px-6 pt-14 pb-16 lg:px-8 lg:pt-16">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-[#172B4D] lg:text-[54px] [text-wrap:balance]">
                {tr(
                  'Home nursing bookings, simplified in one place.',
                  'होम नर्सिंग बुकिंग, एक ही आसान ऐप में।'
                )}
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#4A5D75] lg:text-lg">
                {tr(
                  'Register free, meet families in a guided interview, and accept 2-day, weekly, or 1-year home care assignments.',
                  'निःशुल्क जुड़ें, इंटरव्यू के ज़रिए परिवारों से मिलें और 2 दिन, साप्ताहिक या 1 साल की होम-केयर बुकिंग पाएं।'
                )}
              </p>

              {/* Single Primary CTA + Main Site Link */}
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
                <Link
                  href={portalHref}
                  className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-[#145DA0] px-7 text-sm font-bold text-white transition-colors hover:bg-[#0F487D]"
                >
                  {user
                    ? tr('Open My Portal', 'मेरा पोर्टल खोलें')
                    : tr('Register as a Nurse — Free', 'नर्स के रूप में जुड़ें — निःशुल्क')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="https://marutidreamkits.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-6 text-sm font-semibold text-[#172B4D] transition-colors hover:bg-slate-50"
                >
                  {tr('Need a Nurse? Visit marutidreamkits.com', 'नर्स चाहिए? marutidreamkits.com')}
                  <ExternalLink className="h-4 w-4 text-[#145DA0]" />
                </a>
              </div>

              {/* Clean unboxed inline trust metadata (Zero-Pill Discipline) */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-slate-500">
                <span>{tr('Free Nurse Registration', 'निःशुल्क पंजीकरण')}</span>
                <span aria-hidden="true">·</span>
                <span>{tr('Only Photo ID & Address Mandatory', 'केवल ID और पता अनिवार्य')}</span>
                <span aria-hidden="true">·</span>
                <span>{tr('Guided Family Interviews', 'परिवार के साथ इंटरव्यू')}</span>
              </div>
            </div>

            {/* WP Remote–Style Product Preview Frame combining Real Photo + Onsurity App Quick Cards */}
            <div className="mt-11 overflow-hidden rounded-3xl border border-slate-200 bg-[#F8FAFC] p-3 shadow-sm lg:p-4">
              <div className="grid grid-cols-12 items-stretch gap-4">
                {/* Left: Clean Editorial Documentary Photo */}
                <div className="col-span-7 overflow-hidden rounded-2xl bg-slate-100">
                  <img
                    src="/src/assets/images/natural_nurse_portrait_1795998701878.jpg"
                    alt="Indian home-care nurse smiling warmly with an elderly woman at home"
                    referrerPolicy="no-referrer"
                    className="h-full min-h-[360px] w-full object-cover"
                  />
                </div>

                {/* Right: Compact App-Style Action Cards (Onsurity warmth inside WP Remote frame) */}
                <div className="col-span-5 flex flex-col justify-between gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <Link
                      href={portalHref}
                      className="flex flex-col justify-between rounded-2xl bg-[#EDF4FF] p-4 transition-colors hover:bg-[#E2EEFF]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#145DA0]">01</span>
                        <UserPlus className="h-4 w-4 text-[#145DA0]" />
                      </div>
                      <div className="mt-4">
                        <p className="font-display text-sm font-bold text-[#172B4D]">
                          {tr('Quick Sign-Up', 'तेज़ पंजीकरण')}
                        </p>
                        <p className="mt-0.5 text-xs text-[#4A5D75]">
                          {tr('2-min mobile OTP', '2 मिनट OTP साइन-अप')}
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/documents-required"
                      className="flex flex-col justify-between rounded-2xl bg-[#E6F7F5] p-4 transition-colors hover:bg-[#D7F1EE]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#0F766E]">02</span>
                        <FileText className="h-4 w-4 text-[#0F766E]" />
                      </div>
                      <div className="mt-4">
                        <p className="font-display text-sm font-bold text-[#172B4D]">
                          {tr('2 Mandatory Docs', '2 ज़रूरी दस्तावेज़')}
                        </p>
                        <p className="mt-0.5 text-xs text-[#4A5D75]">
                          {tr('ID & address proof', 'पहचान और पता प्रमाण')}
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/how-it-works"
                      className="flex flex-col justify-between rounded-2xl bg-[#EEF7EA] p-4 transition-colors hover:bg-[#E1F1DA]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#2F6B2F]">03</span>
                        <Handshake className="h-4 w-4 text-[#2F6B2F]" />
                      </div>
                      <div className="mt-4">
                        <p className="font-display text-sm font-bold text-[#172B4D]">
                          {tr('Family Interview', 'परिवार इंटरव्यू')}
                        </p>
                        <p className="mt-0.5 text-xs text-[#4A5D75]">
                          {tr('Arranged before duty', 'ड्यूटी से पहले सत्र')}
                        </p>
                      </div>
                    </Link>

                    <Link
                      href={user ? '/nurse/verified-badge' : '/login'}
                      className="flex flex-col justify-between rounded-2xl bg-[#EEF1FF] p-4 transition-colors hover:bg-[#E2E7FF]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#145DA0]">04</span>
                        <ShieldCheck className="h-4 w-4 text-[#145DA0]" />
                      </div>
                      <div className="mt-4">
                        <p className="font-display text-sm font-bold text-[#172B4D]">
                          {tr('Get Verified', 'वेरिफाइड बनें')}
                        </p>
                        <p className="mt-0.5 text-xs text-[#4A5D75]">
                          {tr('Maruti Dreamkits', 'मारुति ड्रीमकिट्स')}
                        </p>
                      </div>
                    </Link>
                  </div>

                  {/* Quick Bottom Bar inside Preview Frame */}
                  <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5">
                    <div>
                      <p className="text-xs font-semibold text-[#1BA39C]">
                        {tr('Flexible Care Durations', 'लचीली बुकिंग अवधि')}
                      </p>
                      <p className="font-display text-sm font-bold text-[#172B4D]">
                        {tr('2 Days · 1 Week · 1 Month · 1 Year', '2 दिन · 1 सप्ताह · 1 महीना · 1 साल')}
                      </p>
                    </div>
                    <Link
                      href="/how-it-works"
                      className="inline-flex h-9 items-center gap-1 rounded-lg bg-slate-100 px-3 text-xs font-bold text-[#172B4D] hover:bg-slate-200"
                    >
                      {tr('Walkthrough', 'प्रक्रिया')}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. WP Remote Style Interactive Tabbed Feature Showcase */}
        <section className="mx-auto max-w-7xl px-6 py-16 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#172B4D]">
                {tr('How Maruti Dreamkits works for nurses', 'नर्सों के लिए आसान प्रक्रिया')}
              </h2>
              <p className="mt-1 text-sm text-[#4A5D75]">
                {tr('Click any step to preview the workflow.', 'प्रक्रिया देखने के लिए किसी भी चरण पर क्लिक करें।')}
              </p>
            </div>
            <Link
              href="/how-it-works"
              className="inline-flex items-center gap-1 text-sm font-bold text-[#145DA0] hover:underline"
            >
              {tr('Open animated infographic', 'एनिमेटेड इन्फोग्राफिक देखें')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Segmented Horizontal Tabs */}
          <div className="mt-7 grid grid-cols-4 gap-2 rounded-2xl bg-slate-100 p-1.5">
            {desktopWorkflowTabs.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDesktopTab(idx)}
                className={`rounded-xl px-4 py-3 text-left text-sm font-bold transition-all ${
                  desktopTab === idx
                    ? 'bg-white text-[#145DA0] shadow-xs'
                    : 'text-[#4A5D75] hover:text-[#172B4D]'
                }`}
              >
                {item.tab}
              </button>
            ))}
          </div>

          {/* Active Tab Panel */}
          <div className="mt-5 grid grid-cols-12 items-stretch gap-6 rounded-3xl border border-slate-200 bg-white p-6 lg:p-8">
            <div className="col-span-6 flex flex-col justify-between py-2">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#172B4D] [text-wrap:balance]">
                  {activeDesktopTab.heading}
                </h3>
                <ul className="mt-5 space-y-3">
                  {activeDesktopTab.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5 text-sm font-medium text-[#4A5D75]">
                      <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#1BA39C]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-7">
                <Link
                  href={activeDesktopTab.href}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D]"
                >
                  {activeDesktopTab.cta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="col-span-6 overflow-hidden rounded-2xl bg-slate-100">
              <img
                src={activeDesktopTab.image}
                alt={activeDesktopTab.alt}
                referrerPolicy="no-referrer"
                className="h-full max-h-[300px] w-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* 3. Care Specialties Compact Strip (Bridging PharmEasy visual clarity on Desktop) */}
        <section id="specialties" className="border-y border-slate-200/80 bg-white py-12">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#172B4D]">
                {tr('Care categories families book most', 'परिवारों द्वारा सबसे अधिक बुक की जाने वाली सेवाएं')}
              </h2>
              <Link href="/homecare-services" className="text-sm font-semibold text-[#145DA0] hover:underline">
                {tr('Explore all 10 care services →', 'सभी 10 देखभाल सेवाएं देखें →')}
              </Link>
            </div>
            <div className="grid grid-cols-5 gap-4">
              {careCategories.map((cat) => {
                const Icon = cat.icon;
                return (
                  <Link
                    key={cat.id}
                    href="/homecare-services"
                    className={`flex flex-col justify-between rounded-2xl ${cat.bg} p-4 transition-transform hover:-translate-y-0.5`}
                  >
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${cat.iconBg}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="mt-4">
                      <p className="font-display text-sm font-bold text-[#172B4D]">{cat.title}</p>
                      <p className="mt-0.5 text-xs text-[#4A5D75]">{cat.tag}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3.5 Three Audience Pathways — One Ecosystem. Three Ways to Connect. */}
        <section className="mx-auto max-w-7xl px-6 pt-14 pb-2 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-[0.12em] text-[#1BA39C] uppercase">
              {tr('Maruti Dreamkits Ecosystem', 'मारुति ड्रीमकिट्स इकोसिस्टम')}
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#172B4D]">
              {tr('One Ecosystem. Three Ways to Connect.', 'एक इकोसिस्टम। जुड़ने के तीन तरीके।')}
            </h2>
            <p className="mt-2 text-sm text-[#4A5D75]">
              {tr(
                'Whether you deliver care, need trusted nursing at home, or operate a homecare agency, start on the path built for you.',
                'चाहे आप नर्स हों, परिवार के लिए होमकेयर खोज रहे हों, या होमकेयर एजेंसी चलाते हों—अपना रास्ता चुनें।'
              )}
            </p>
          </div>

          <div className="mt-7 grid grid-cols-3 gap-5">
            {/* Pathway 1: Nurses */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-[#145DA0]/40">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF4FF] text-[#145DA0]">
                    <Stethoscope className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-400">01</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-[#172B4D]">
                  {tr('For Nurses & Healthcare Professionals', 'नर्सों और हेल्थकेयर प्रोफेशनल्स के लिए')}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4A5D75]">
                  {tr(
                    'Register free, complete document & clinical verification, interview with families, and manage daily home-care assignments.',
                    'निःशुल्क जुड़ें, सत्यापन पूरा करें, परिवारों के साथ इंटरव्यू करें और होम-केयर असाइनमेंट पाएं।'
                  )}
                </p>
              </div>
              <div className="mt-6">
                <Link
                  href={portalHref}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#145DA0] px-4 text-xs font-bold text-white transition-colors hover:bg-[#0F487D]"
                >
                  {tr('Join as a Nurse', 'नर्स के रूप में जुड़ें')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Pathway 2: Families & Patients */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-[#1BA39C]/50">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6F7F5] text-[#0F766E]">
                    <HeartPulse className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-400">02</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-[#172B4D]">
                  {tr('For Families & Patients', 'परिवारों और मरीजों के लिए')}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4A5D75]">
                  {tr(
                    'Submit a confidential care enquiry for home nursing, elderly care, post-surgery recovery, or specialised homecare coordinated by our Admin desk.',
                    'होम नर्सिंग, बुजुर्ग देखभाल या रिकवरी केयर के लिए गोपनीय अनुरोध भेजें और सत्यापित नर्स से जुड़ें।'
                  )}
                </p>
              </div>
              <div className="mt-6">
                <Link
                  href="/homecare-services"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#145DA0] bg-white px-4 text-xs font-bold text-[#145DA0] transition-colors hover:bg-[#EDF4FF]"
                >
                  {tr('Explore Homecare Services', 'होमकेयर सेवाएं देखें')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Pathway 3: Agencies & Providers */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#172B4D]/15 bg-[#172B4D] p-6 text-white">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#5EEAD4]">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-400">03</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-white">
                  {tr('For Agencies & Healthcare Providers', 'एजेंसियों और हेल्थकेयर प्रदाताओं के लिए')}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  {tr(
                    'Run homecare operations, nurse management, daily care plans, vitals tracking, and white-label portals with DreamCare OS.',
                    'DreamCare OS के साथ नर्स प्रबंधन, दैनिक केयर प्लान, वाइटल्स ट्रैकिंग और व्हाइट-लेबल होमकेयर संचालन करें।'
                  )}
                </p>
              </div>
              <div className="mt-6">
                <Link
                  href="/dreamcare-os"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-[#172B4D] transition-colors hover:bg-slate-100"
                >
                  {tr('Explore DreamCare OS', 'DreamCare OS देखें')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Prominent Main Website CTA Banner (marutidreamkits.com) */}
        <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
          <div className="grid grid-cols-12 items-center gap-8 overflow-hidden rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#144272] to-[#0E5A6D] p-8 text-white lg:p-10">
            <div className="col-span-7 space-y-3">
              <p className="text-xs font-bold tracking-wider text-teal-200">marutidreamkits.com</p>
              <h2 className="font-display text-3xl font-extrabold leading-tight">
                {tr('Looking to hire a nurse for your family?', 'क्या आप अपने परिवार के लिए नर्स खोज रहे हैं?')}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-slate-200">
                {tr(
                  'Visit our main Maruti Dreamkits website to search nurses by preference, schedule an intro session, and book home care for 2 days, 1 week, or 1 year.',
                  'हमारी मुख्य वेबसाइट marutidreamkits.com पर जाएं, अपनी पसंद से नर्स चुनें, इंटरव्यू शेड्यूल करें और 2 दिन से 1 साल तक होम-केयर बुक करें।'
                )}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="https://marutidreamkits.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-6 text-sm font-bold text-[#0F2C59] transition-colors hover:bg-slate-100"
                >
                  {tr('Visit marutidreamkits.com', 'marutidreamkits.com पर जाएं')}
                  <ExternalLink className="h-4 w-4" />
                </a>
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/30 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  {tr('I am a Nurse — Register Free', 'मैं एक नर्स हूँ — निःशुल्क जुड़ें')}
                </Link>
              </div>
            </div>
            <div className="col-span-5">
              <div className="overflow-hidden rounded-2xl border border-white/20">
                <img
                  src="/src/assets/images/natural_family_care_1795998703388.jpg"
                  alt="Indian family meeting a home-care nurse"
                  referrerPolicy="no-referrer"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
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
      desc: tr('Answer 10 practical home-care questions and submit consent.', '10 आसान होम-केयर सवालों के जवाब दें और सहमति सबमिट करें।'),
    },
    {
      num: '05',
      title: tr('Get Verified with Maruti Dreamkits & Meet Families', 'वेरिफाइड बनें और परिवारों से जुड़ें'),
      desc: tr('We arrange family interviews for 2-day, weekly, or long-term bookings.', 'हम 2 दिन, साप्ताहिक या लंबी बुकिंग के लिए इंटरव्यू तय करते हैं।'),
    },
  ];

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#172B4D] sm:text-3xl">
            {tr('How Maruti Dreamkits Nurse Verification Works', 'मारुति ड्रीमकिट्स नर्स सत्यापन कैसे काम करता है')}
          </h1>
          <p className="mt-1 text-sm text-[#4A5D75]">
            {tr(
              '5 simple steps from sign-up to guided family interviews.',
              'पंजीकरण से परिवार के साथ इंटरव्यू तक 5 आसान चरण।'
            )}
          </p>
        </div>

        {/* Animated Interactive Infographic */}
        <VerificationInfographic />

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {steps.map((s) => (
            <SurfaceCard key={s.num} className="p-4 sm:p-5">
              <span className="font-mono text-xs font-bold text-[#1BA39C]">
                {tr(`Step ${s.num}`, `चरण ${s.num}`)}
              </span>
              <h2 className="mt-1 text-base font-bold text-[#172B4D]">{s.title}</h2>
              <p className="mt-1 text-sm text-[#4A5D75]">{s.desc}</p>
            </SurfaceCard>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <h3 className="text-base font-bold text-[#172B4D]">
              {tr('Ready to get started?', 'क्या आप शुरू करने के लिए तैयार हैं?')}
            </h3>
            <p className="mt-0.5 text-sm text-[#4A5D75]">
              {tr('Free nurse registration. Save your draft anytime.', 'निःशुल्क पंजीकरण। किसी भी समय ड्राफ्ट सेव करें।')}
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
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#172B4D] sm:text-3xl">
            {tr('Documents Checklist', 'दस्तावेज़ों की सूची')}
          </h1>
          <p className="mt-1 text-sm text-[#4A5D75]">
            {tr(
              'Only Photo ID & Address Proof are mandatory. Nursing & police certificates are good to have.',
              'केवल फोटो पहचान पत्र और पते का प्रमाण अनिवार्य है। नर्सिंग और पुलिस दस्तावेज़ वैकल्पिक (होना बेहतर) हैं।'
            )}
          </p>
        </div>

        <div className="space-y-3">
          {docs.map((doc) => (
            <SurfaceCard key={doc.key} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F4FB] text-[#145DA0]">
                  <ClipboardCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#172B4D]">{doc.label}</h2>
                  <p className="text-xs text-[#4A5D75]">{doc.subtitle}</p>
                </div>
              </div>

              <span
                className={`w-fit shrink-0 text-xs font-bold ${
                  doc.required ? 'text-[#145DA0]' : 'text-emerald-700'
                }`}
              >
                {doc.required
                  ? tr('Mandatory', 'अनिवार्य')
                  : tr('Not mandatory · Good to have', 'अनिवार्य नहीं · होना बेहतर')}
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
