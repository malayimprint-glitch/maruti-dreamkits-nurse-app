import { useState } from 'react';
import { Link } from 'wouter';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Award,
  Bandage,
  BookOpen,
  BriefcaseMedical,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ExternalLink,
  Gift,
  Headphones,
  HeartPulse,
  Home,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  UserCheck,
  Wind,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { ModalSheet, SurfaceCard } from '@/components/ui-kit';
import { VerificationInfographic } from '@/components/VerificationInfographic';
import {
  DreamCareRewardsShowcase,
  FourStepJourneyInfographic,
  HeroVisualShowcase,
  IMG_CELEBRATION,
  IMG_FEMALE_VITALS,
  IMG_MALE_ELDERLY,
  IMG_MALE_MOBILE,
  IMG_MALE_REHAB,
  IMG_TEAM_TABLET,
  OldVsNewInfographic,
  SafePhoto,
} from '@/components/HomepageVisuals';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';
import { ENABLE_EXTRAS } from '@/lib/features';

interface BenefitCardItem {
  id: string;
  title: string;
  tagline: string;
  photo: string;
  alt: string;
  icon: typeof BriefcaseMedical;
  details: string[];
  ctaLabel: string;
  ctaHref: string;
}

interface SpecialtyItem {
  id: string;
  title: string;
  short: string;
  icon: typeof HeartPulse;
  focus: string;
}

export function WelcomePage() {
  const { user, meta } = useAuth();
  const { tr } = useLanguage();
  const reduced = useReducedMotion();

  const isStaff = user?.role === 'admin' || user?.role === 'clinical_reviewer';
  const registerOrPortalHref = user ? (isStaff ? '/admin/dashboard' : '/nurse/dashboard') : '/register';

  const badgeFee = meta?.platformSettings?.verified_badge_fee_inr;
  const freePlan = meta?.subscriptionPlans?.find((p) => p.code === 'free');
  const freeMonthlyLimit = freePlan?.monthly_application_limit;
  const mandatoryDocLabels = (meta?.documentTypes || [])
    .filter((d) => d.required)
    .map((d) => d.label);

  const [selectedBenefit, setSelectedBenefit] = useState<BenefitCardItem | null>(null);
  const [selectedSpecialty, setSelectedSpecialty] = useState<SpecialtyItem | null>(null);
  const [activeInfoModal, setActiveInfoModal] = useState<'rewards' | 'verification' | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Visual Photo-Led Benefits — Real Male & Female Indian Nurses in Action
  const visualBenefits: BenefitCardItem[] = [
    {
      id: 'opportunities',
      title: 'Matched Homecare Shifts',
      tagline: 'Day, night & live-in duties near you.',
      photo: IMG_MALE_ELDERLY,
      alt: 'Indian male homecare nurse checking blood pressure of a smiling senior man at home',
      icon: BriefcaseMedical,
      details: [
        'Choose from Day, Night, 12-hour, 24-hour, Visiting, or Live-in shifts.',
        'See locality, shift duration, care type, and required skills upfront.',
        'Apply in one tap whenever you are available.',
      ],
      ctaLabel: user ? 'Open Opportunities' : 'Register to Explore',
      ctaHref: user ? '/nurse/duties' : '/register',
    },
    {
      id: 'profile',
      title: 'One Digital Nurse Profile',
      tagline: 'Upload docs once. Apply in seconds.',
      photo: IMG_MALE_MOBILE,
      alt: 'Indian male nurse smiling while checking his nurse profile on a smartphone',
      icon: Smartphone,
      details: [
        'Store qualifications, skills, shift preferences, and ID proofs in one private vault.',
        'No more repeatedly sending documents on WhatsApp or paper.',
        'Switch your availability on or off anytime.',
      ],
      ctaLabel: user ? 'Edit My Profile' : 'Build Your Profile',
      ctaHref: user ? '/nurse/profile' : '/register',
    },
    {
      id: 'support',
      title: 'Real Human Coordination',
      tagline: 'Dedicated team guides every placement.',
      photo: IMG_TEAM_TABLET,
      alt: 'Male and female Indian nurses reviewing care plans together on a tablet',
      icon: Headphones,
      details: [
        'Track every application clearly from shortlist to confirmed duty offer.',
        'Our coordinators arrange introductions and stay available during duties.',
        'Direct portal helpdesk whenever you need support.',
      ],
      ctaLabel: 'See How It Works',
      ctaHref: '/how-it-works',
    },
    {
      id: 'rehab',
      title: 'Work That Values Your Skills',
      tagline: 'Put specialised clinical care to work.',
      photo: IMG_MALE_REHAB,
      alt: 'Indian male nurse supporting an older patient during home recovery walking exercises',
      icon: Activity,
      details: [
        'Opportunities spanning elderly care, stroke recovery, post-surgery, and critical care.',
        'Showcase your ANM, GNM, B.Sc., or caregiving strengths clearly.',
        'Build a verified track record of completed homecare duties.',
      ],
      ctaLabel: user ? 'Browse Duties' : 'Register Free',
      ctaHref: user ? '/nurse/duties' : '/register',
    },
    {
      id: 'clarity',
      title: 'Safe, Clear Homecare',
      tagline: 'Know shift details before you accept.',
      photo: IMG_FEMALE_VITALS,
      alt: 'Indian female nurse smiling while checking pulse vitals of an elderly woman at home',
      icon: ShieldCheck,
      details: [
        'Clear shift timings, care expectations, and duty workspace inside the app.',
        'Log daily vitals and shift handovers cleanly from your phone.',
        'Transparent profile review and optional Verified Badge.',
      ],
      ctaLabel: user ? 'Open My Portal' : 'Join Now',
      ctaHref: user ? '/nurse/dashboard' : '/register',
    },
    ...(ENABLE_EXTRAS
      ? [
          {
            id: 'rewards',
            title: 'Recognition & Rewards',
            tagline: 'Earn points & bi-monthly celebrations.',
            photo: IMG_CELEBRATION,
            alt: 'Two Indian male nurses and one Indian female nurse smiling proudly together',
            icon: Gift,
            details: [
              'Collect points for reliable duties, 5-minute learning guides, and nurse referrals.',
              'Celebrate milestones every two months with DreamCare Rewards.',
              'Grow your professional reputation over time.',
            ],
            ctaLabel: user ? 'Open Rewards' : 'Join & Earn',
            ctaHref: user ? '/nurse/rewards' : '/register',
          },
        ]
      : []),
  ];

  // Compact Visual Care Specialties (Zero Legal Footnotes on Homepage)
  const specialties: SpecialtyItem[] = [
    {
      id: 'general-homecare',
      title: 'General Homecare',
      short: 'Vitals & daily nursing',
      icon: Stethoscope,
      focus: 'Routine home nursing care, daily vitals charting, and doctor-ordered medication routines.',
    },
    {
      id: 'elderly-care',
      title: 'Elderly Care',
      short: 'Mobility & senior support',
      icon: HeartPulse,
      focus: 'Dignified daily assistance, mobility support, fall prevention, and gentle companionship.',
    },
    {
      id: 'post-hospitalisation',
      title: 'Post-Hospital Care',
      short: 'Recovery after discharge',
      icon: Activity,
      focus: 'Structured recovery monitoring following surgery or hospital discharge at home.',
    },
    {
      id: 'stroke-recovery',
      title: 'Stroke Recovery',
      short: 'Home rehab & mobility',
      icon: UserCheck,
      focus: 'Assisted walking, safe positioning, feeding routines, and therapy follow-through.',
    },
    {
      id: 'critical-care',
      title: 'Critical Care',
      short: 'High-dependency shifts',
      icon: ShieldCheck,
      focus: 'Continuous observation, oxygen vigilance, and structured clinical care charting.',
    },
    {
      id: 'tracheostomy',
      title: 'Tracheostomy Care',
      short: 'Airway & suction care',
      icon: Wind,
      focus: 'Airway hygiene, stoma care, and calm safety readiness under clinical care plans.',
    },
    {
      id: 'ryles-tube',
      title: 'Feeding Support',
      short: 'Ryles tube & nutrition',
      icon: ClipboardCheck,
      focus: 'Safe positioning, scheduled enteral feeds, hydration tracking, and hygiene care.',
    },
    {
      id: 'wound-care',
      title: 'Wound Care',
      short: 'Clean dressing routines',
      icon: Bandage,
      focus: 'Aseptic dressing support and daily skin-healing observation at home.',
    },
    {
      id: 'long-term-care',
      title: 'Long-Term Care',
      short: 'Day, night & live-in',
      icon: Home,
      focus: 'Ongoing homecare routines with clear schedules and continuous coordinator support.',
    },
  ];

  const learningPillars = [
    { icon: HeartPulse, label: 'Homecare Basics' },
    { icon: ShieldCheck, label: 'Infection Hygiene' },
    { icon: Activity, label: 'Patient Safety' },
    { icon: ClipboardCheck, label: 'Shift Handover' },
  ];

  const verifyStages = [
    {
      step: '01',
      label: 'Free Profile Review',
      sub: 'Basic profile + 2 ID docs',
      icon: Smartphone,
    },
    {
      step: '02',
      label: 'Skill & Credential Check',
      sub: 'Match specialised shifts',
      icon: Stethoscope,
    },
    {
      step: '03',
      label: 'Optional Verified Badge',
      sub:
        typeof badgeFee === 'number'
          ? `Optional assessment · ₹${badgeFee} (Inclusive of 18% GST)`
          : 'Stand out with extra trust · ₹500 (Incl. 18% GST)',
      icon: Award,
    },
  ];

  // Crisp, Short FAQs (Essential Questions, 1–2 Short Sentences Each)
  const faqs = [
    {
      q: 'Who can join Maruti Dreamkits?',
      a: 'Qualified nurses (ANM, GNM, B.Sc., M.Sc. Nursing) and experienced homecare caregivers—both men and women—can register.',
    },
    {
      q: 'Is registration free?',
      a: `Yes, signing up, building your profile, and profile approval are completely free.${
        typeof freeMonthlyLimit === 'number' && freeMonthlyLimit > 0
          ? ` Approved nurses can apply to up to ${freeMonthlyLimit} duties per month on the Free plan.`
          : ''
      }`,
    },
    {
      q: 'Which documents do I need to start?',
      a:
        mandatoryDocLabels.length > 0
          ? `Only ${mandatoryDocLabels.join(' and ')} are needed to begin. Nursing certificates and experience letters can be added anytime.`
          : 'Only Government Photo ID and Current Address Proof are needed to begin. Nursing certificates can be added anytime.',
    },
    {
      q: 'How do I get homecare duties?',
      a: 'Once your profile is approved, browse nearby opportunities inside the app, apply in one tap, and our team coordinates your confirmed assignment.',
    },
    ...(ENABLE_EXTRAS
      ? [
          {
            q: 'How does DreamCare Rewards work?',
            a: 'Earn points through completed duties, short 5-minute learning guides, and nurse referrals—recognised every two months inside your portal.',
          },
        ]
      : []),
    {
      q: 'How are Nurse Pro Plan and Verified Badge fees priced?',
      a: 'Nurse Pro Plan (₹299/month, SAC 998314) and the optional Verified Badge assessment (₹500, SAC 998519) are inclusive of 18% GST with downloadable Rule 46 CGST tax invoices.',
    },
  ];

  return (
    <PublicShell>
      {/* =====================================================================
          SECTION A: VISUAL HERO — INSTANT CLARITY IN 3 SECONDS
      ===================================================================== */}
      <section className="border-b border-[#DCE6DE] bg-[#F8F7F1]">
        <div className="mx-auto max-w-7xl px-4 pt-8 pb-12 sm:px-6 lg:px-8 lg:pt-12 lg:pb-16">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Concise Punchy Left Column */}
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col justify-center lg:col-span-6"
            >
              <p className="text-sm font-bold text-[#214C38]">
                {tr('Maruti Dreamkits · Homecare Nurse Network', 'मारुति ड्रीमकिट्स · होमकेयर नर्स नेटवर्क')}
              </p>

              <h1 className="mt-3 font-editorial text-[34px] font-semibold leading-[1.1] text-[#29332D] sm:text-5xl lg:text-[52px] [text-wrap:balance]">
                Better Homecare Shifts. Real Support. Real Rewards.
              </h1>

              <p className="mt-4 max-w-lg text-[16px] leading-relaxed text-[#4C5D53] sm:text-lg">
                One free nurse profile to discover matched duties, grow your skills, and get recognised.
              </p>

              {/* Primary + Secondary CTAs */}
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href={registerOrPortalHref}
                  className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#214C38] px-7 text-[15px] font-bold text-white transition-all hover:bg-[#193A2B] active:scale-[0.98]"
                >
                  {user ? 'Open My Nurse Portal' : 'Register Free as a Nurse'}
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <button
                  type="button"
                  onClick={() => scrollToSection('how-it-works')}
                  className="inline-flex h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#8EAA91] bg-white px-6 text-[15px] font-semibold text-[#214C38] transition-colors hover:bg-[#E4F1E7] cursor-pointer"
                >
                  See How It Works
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>

              {/* Visual 4-Icon Quick Pillars */}
              <div className="mt-8 grid grid-cols-2 gap-3 border-t border-[#DCE6DE] pt-6 sm:grid-cols-4">
                {[
                  { icon: BriefcaseMedical, label: 'Nearby Shifts' },
                  { icon: ShieldCheck, label: 'Verified Profile' },
                  { icon: Headphones, label: 'Team Support' },
                  ...(ENABLE_EXTRAS
                    ? [{ icon: Gift, label: 'Rewards' }]
                    : [{ icon: ClipboardCheck, label: 'Safety Screened' }]),
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E4F1E7] text-[#214C38]">
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <span className="text-xs font-bold leading-tight text-[#29332D]">{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            {/* Right: Animated Male & Female Nurse Visual Showcase */}
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <HeroVisualShowcase />
            </motion.div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION B: MORE THAN JUST FINDING YOUR NEXT DUTY (PHOTO-LED GRID)
      ===================================================================== */}
      <section id="nurse-benefits" className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-bold text-[#214C38]">Why Nurses Choose Us</p>
              <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#29332D] sm:text-4xl [text-wrap:balance]">
                More Than Just Finding Your Next Duty.
              </h2>
            </div>
            <p className="text-sm font-medium text-[#4C5D53]">Tap any card to explore</p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visualBenefits.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedBenefit(item)}
                  initial={reduced ? false : { opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.38, delay: idx * 0.05 }}
                  whileHover={reduced ? undefined : { y: -4 }}
                  className="group flex flex-col overflow-hidden rounded-[24px] border border-[#DCE6DE] bg-[#F8F7F1] text-left transition-colors hover:border-[#214C38]/40 hover:bg-white cursor-pointer"
                >
                  {/* Real Male & Female Nurse Action Photo */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E4F1E7]">
                    <SafePhoto
                      src={item.photo}
                      alt={item.alt}
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute bottom-3 left-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#214C38] text-white shadow-sm">
                      <Icon className="h-6 w-6" />
                    </span>
                  </div>

                  {/* Ultra-Clean Minimal Caption */}
                  <div className="flex flex-1 items-center justify-between gap-3 p-5">
                    <div>
                      <h3 className="text-base font-bold text-[#29332D]">{item.title}</h3>
                      <p className="mt-0.5 text-sm text-[#4C5D53]">{item.tagline}</p>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E4F1E7] text-[#214C38] transition-transform group-hover:translate-x-0.5 group-hover:bg-[#214C38] group-hover:text-white">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION C: GRAPHICAL INFOGRAPHIC — TRADITIONAL vs MARUTI DREAMKITS
      ===================================================================== */}
      <section className="border-y border-[#DCE6DE] bg-[#F8F7F1] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <OldVsNewInfographic />
        </div>
      </section>

      {/* =====================================================================
          SECTION D: GRAPHICAL 4-STEP JOURNEY ROADMAP
      ===================================================================== */}
      <section id="how-it-works" className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FourStepJourneyInfographic
            registerHref={registerOrPortalHref}
            isLoggedIn={Boolean(user)}
          />
        </div>
      </section>

      {/* =====================================================================
          SECTION E: CARE SPECIALTIES — CLEAN ICONIC TILES (NO ELIGIBILITY NOTE)
      ===================================================================== */}
      <section id="opportunities" className="border-y border-[#DCE6DE] bg-[#F8F7F1] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div>
              <p className="text-sm font-bold text-[#214C38]">Care Specialties</p>
              <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#29332D] sm:text-4xl [text-wrap:balance]">
                Find Work That Matches Your Skills.
              </h2>
            </div>
            <Link
              href="/homecare-services"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#214C38] underline-offset-4 hover:underline"
            >
              All specialties
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {specialties.map((spec, idx) => {
              const Icon = spec.icon;
              return (
                <motion.button
                  key={spec.id}
                  type="button"
                  onClick={() => setSelectedSpecialty(spec)}
                  initial={reduced ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, delay: idx * 0.03 }}
                  whileHover={reduced ? undefined : { y: -2 }}
                  className="group flex items-center gap-4 rounded-2xl border border-[#DCE6DE] bg-white p-4 text-left transition-colors hover:border-[#214C38]/50 hover:bg-[#E4F1E7]/40 cursor-pointer"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E4F1E7] text-[#214C38] transition-colors group-hover:bg-[#214C38] group-hover:text-white">
                    <Icon className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-bold text-[#29332D]">{spec.title}</h3>
                    <p className="mt-0.5 text-xs text-[#4C5D53]">{spec.short}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#8EAA91] transition-transform group-hover:translate-x-0.5 group-hover:text-[#214C38]" />
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION F: VERIFICATION PATH (+ PHASE 7 REWARDS/LEARNING WHEN ENABLED)
      ===================================================================== */}
      <section id="rewards-learning" className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
          {ENABLE_EXTRAS && (
            <DreamCareRewardsShowcase
              isNurseLoggedIn={Boolean(user && !isStaff)}
              onOpenRewardsInfo={() => setActiveInfoModal('rewards')}
            />
          )}

          {/* Compact Visual Learn & Verify Strip */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Learning Visual Card (Phase 7) */}
            {ENABLE_EXTRAS && (
              <div className="flex flex-col justify-between rounded-[26px] border border-[#DCE6DE] bg-[#F8F7F1] p-6 sm:p-7 lg:col-span-6">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#214C38]">
                    <BookOpen className="h-4 w-4" />
                    <span>5-Minute Learning Guides</span>
                  </div>
                  <h3 className="mt-2 font-editorial text-2xl font-semibold text-[#29332D] sm:text-3xl">
                    Keep Learning on Mobile.
                  </h3>
                  <p className="mt-1.5 text-sm text-[#4C5D53]">
                    Quick practical refreshers built for busy homecare nurses.
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    {learningPillars.map((pillar) => {
                      const Icon = pillar.icon;
                      return (
                        <div
                          key={pillar.label}
                          className="flex items-center gap-3 rounded-2xl border border-[#DCE6DE] bg-white p-3.5"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E4F1E7] text-[#214C38]">
                            <Icon className="h-5 w-5" />
                          </span>
                          <span className="text-xs font-bold text-[#29332D]">{pillar.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#DCE6DE] pt-4 text-xs font-bold text-[#214C38]">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4" />
                    Track completed guides in your dashboard
                  </span>
                  <Link href={user ? '/nurse/learning' : '/register'} className="inline-flex items-center gap-1 hover:underline">
                    Start <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}

            {/* 3-Stage Visual Trust / Verification Card */}
            <div
              className={`flex flex-col justify-between rounded-[26px] border border-[#DCE6DE] bg-[#E4F1E7]/65 p-6 sm:p-7 ${
                ENABLE_EXTRAS ? 'lg:col-span-6' : 'lg:col-span-12'
              }`}
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#214C38]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Simple Verification Path</span>
                </div>
                <h3 className="mt-2 font-editorial text-2xl font-semibold text-[#29332D] sm:text-3xl">
                  Stand Out With a Verified Profile.
                </h3>

                <div className="mt-5 space-y-3">
                  {verifyStages.map((stage) => {
                    const Icon = stage.icon;
                    return (
                      <div
                        key={stage.step}
                        className="flex items-center gap-3.5 rounded-2xl border border-[#DCE6DE] bg-white p-3.5"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#214C38] font-mono text-xs font-bold text-white tabular-nums">
                          {stage.step}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#29332D]">{stage.label}</p>
                          <p className="text-xs text-[#4C5D53]">{stage.sub}</p>
                        </div>
                        <Icon className="h-5 w-5 shrink-0 text-[#214C38]" />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#CFE0D3] pt-4">
                <button
                  type="button"
                  onClick={() => setActiveInfoModal('verification')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#214C38] hover:underline cursor-pointer"
                >
                  Understand Verification
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <Link
                  href="/documents-required"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#4C5D53] hover:text-[#214C38]"
                >
                  Documents Checklist
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION K: QUICK ANSWERS (6 COMPACT FAQS)
      ===================================================================== */}
      <section id="faq" className="border-t border-[#DCE6DE] bg-[#F8F7F1] py-14 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-sm font-bold text-[#214C38]">Quick Answers</p>
            <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#29332D] sm:text-4xl [text-wrap:balance]">
              Common Questions.
            </h2>
          </div>

          <div className="mt-7 divide-y divide-[#DCE6DE] rounded-2xl border border-[#DCE6DE] bg-white px-5 sm:px-7">
            {faqs.map((item, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={item.q} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    aria-expanded={open}
                    className="flex min-h-[44px] w-full items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-[15px] font-bold leading-snug text-[#29332D]">{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#214C38] transition-transform duration-200 ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <p className="mt-2 pr-6 text-sm leading-relaxed text-[#4C5D53]">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION L: BOLD VISUAL FINAL CTA + QUIET FAMILY REDIRECT
      ===================================================================== */}
      <section className="bg-white px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mx-auto max-w-7xl space-y-5">
          <div className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[28px] bg-[#214C38] p-7 text-white sm:p-10 lg:grid-cols-12 lg:p-12">
            <div className="space-y-4 lg:col-span-7">
              <p className="text-sm font-bold text-[#E4F1E7]">Ready When You Are</p>
              <h2 className="font-editorial text-3xl font-semibold leading-tight text-white sm:text-4xl [text-wrap:balance]">
                Your Next Nursing Opportunity Starts Here.
              </h2>
              <p className="max-w-lg text-[15px] text-[#E4F1E7]">
                Join male and female nurses building organised, rewarding homecare careers with Maruti Dreamkits.
              </p>
              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href={registerOrPortalHref}
                  className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-white px-7 text-sm font-bold text-[#214C38] transition-colors hover:bg-[#E4F1E7]"
                >
                  {user ? 'Open My Portal' : 'Register Now — Free'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {!user && (
                  <Link
                    href="/login"
                    className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full border border-white/40 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                  >
                    Already Registered? Login
                  </Link>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-[20px] border border-white/15 bg-[#193A2B]">
                <SafePhoto
                  src={IMG_TEAM_TABLET}
                  alt="Indian male and female homecare nurses smiling and planning shifts together"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Quiet Audience Redirect for Families Seeking Homecare */}
          <div className="flex flex-col items-start justify-between gap-2 rounded-2xl border border-[#DCE6DE] bg-[#F8F7F1] px-5 py-3.5 text-xs text-[#4C5D53] sm:flex-row sm:items-center">
            <span>
              <strong className="text-[#29332D]">Looking for homecare for your family?</strong> This portal is for
              nurses. Visit our main website for family homecare bookings.
            </span>
            <a
              href="https://marutidreamkits.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 font-bold text-[#214C38] underline-offset-4 hover:underline"
            >
              marutidreamkits.com
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* =====================================================================
          INTERACTIVE DETAIL SHEETS (ZERO CLUTTER ON MAIN PAGE)
      ===================================================================== */}
      <ModalSheet
        open={Boolean(selectedBenefit)}
        onClose={() => setSelectedBenefit(null)}
        title={selectedBenefit?.title || ''}
        subtitle={selectedBenefit?.tagline}
      >
        {selectedBenefit && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-[#DCE6DE]">
              <SafePhoto
                src={selectedBenefit.photo}
                alt={selectedBenefit.alt}
                className="aspect-[16/9] w-full object-cover object-top"
              />
            </div>
            <ul className="space-y-2.5">
              {selectedBenefit.details.map((d) => (
                <li key={d} className="flex items-start gap-2.5 text-sm leading-relaxed text-[#29332D]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#214C38]" />
                  <span>{d}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-end border-t border-[#E4F1E7] pt-3">
              <Link
                href={selectedBenefit.ctaHref}
                onClick={() => setSelectedBenefit(null)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#214C38] px-5 text-xs font-bold text-white hover:bg-[#193A2B]"
              >
                {selectedBenefit.ctaLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </ModalSheet>

      <ModalSheet
        open={Boolean(selectedSpecialty)}
        onClose={() => setSelectedSpecialty(null)}
        title={selectedSpecialty?.title || ''}
        subtitle={selectedSpecialty?.short}
      >
        {selectedSpecialty && (
          <div className="space-y-4 text-sm text-[#4C5D53]">
            <div className="rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] p-4">
              <p className="text-xs font-bold text-[#214C38]">What This Care Includes</p>
              <p className="mt-1 text-sm leading-relaxed text-[#29332D]">{selectedSpecialty.focus}</p>
            </div>
            <div className="flex justify-end">
              <Link
                href={registerOrPortalHref}
                onClick={() => setSelectedSpecialty(null)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#214C38] px-5 text-xs font-bold text-white hover:bg-[#193A2B]"
              >
                {user ? 'Open Portal' : 'Register as a Nurse'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </ModalSheet>

      <ModalSheet
        open={activeInfoModal === 'rewards'}
        onClose={() => setActiveInfoModal(null)}
        title="DreamCare Rewards"
        subtitle="How your points grow every two months."
      >
        <div className="space-y-4 text-sm text-[#4C5D53]">
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {[
              'Completed Duties',
              '5-Min Learning Guides',
              'Verified Nurse Referrals',
              'Care Excellence',
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] p-3 font-bold text-[#29332D]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#214C38]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-[#4C5D53]">
            Register free to unlock your personal DreamCare Rewards tracker, referral code, and bi-monthly recognition
            milestones inside your Nurse Dashboard.
          </p>
          <div className="flex justify-end">
            <Link
              href={registerOrPortalHref}
              onClick={() => setActiveInfoModal(null)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#214C38] px-5 text-xs font-bold text-white hover:bg-[#193A2B]"
            >
              Register to Join
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </ModalSheet>

      <ModalSheet
        open={activeInfoModal === 'verification'}
        onClose={() => setActiveInfoModal(null)}
        title="How Nurse Verification Works"
        subtitle="Three clear stages—always transparent."
      >
        <div className="space-y-3 text-xs leading-relaxed text-[#4C5D53]">
          <div className="rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] p-3.5">
            <p className="font-bold text-[#29332D]">1. Basic Profile Review (Free)</p>
            <p className="mt-1">Upload Photo ID &amp; Address Proof, add your skills, and complete a quick safety check.</p>
          </div>
          <div className="rounded-xl border border-[#DCE6DE] bg-[#F8F7F1] p-3.5">
            <p className="font-bold text-[#29332D]">2. Skill &amp; Credential Verification</p>
            <p className="mt-1">Add nursing certificates or experience letters to unlock specialised clinical shifts.</p>
          </div>
          <div className="rounded-xl border border-[#DCE6DE] bg-[#E4F1E7]/60 p-3.5">
            <p className="font-bold text-[#214C38]">
              3. Optional Verified Badge{typeof badgeFee === 'number' ? ` (₹${badgeFee})` : ''}
            </p>
            <p className="mt-1 text-[#29332D]">
              Optional original-document check and readiness assessment to stand out with families.
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Link
              href="/documents-required"
              onClick={() => setActiveInfoModal(null)}
              className="inline-flex h-10 items-center rounded-full border border-[#DCE6DE] bg-white px-4 text-xs font-semibold text-[#214C38]"
            >
              Documents Checklist
            </Link>
            <Link
              href={registerOrPortalHref}
              onClick={() => setActiveInfoModal(null)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#214C38] px-5 text-xs font-bold text-white hover:bg-[#193A2B]"
            >
              Register Free
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </ModalSheet>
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
