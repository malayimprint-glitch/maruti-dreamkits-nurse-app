import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  BriefcaseMedical,
  Check,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  FileWarning,
  Gift,
  Headphones,
  HeartPulse,
  MapPin,
  MessageSquareOff,
  PhoneMissed,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Trophy,
  UserCheck,
} from 'lucide-react';

export const IMG_MALE_ELDERLY = '/src/assets/images/male_nurse_elderly_care_1796823394648.jpg';
export const IMG_MALE_MOBILE = '/src/assets/images/male_nurse_mobile_profile_1796823392599.jpg';
export const IMG_TEAM_TABLET = '/src/assets/images/male_female_nurses_team_1796823393782.jpg';
export const IMG_MALE_REHAB = '/src/assets/images/male_nurse_rehab_walk_1796823393282.jpg';
export const IMG_FEMALE_VITALS = '/src/assets/images/female_nurse_vitals_home_1796823395191.jpg';
export const IMG_CELEBRATION = '/src/assets/images/nurses_celebration_recognition_1796823393389.jpg';

export function SafePhoto({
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
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#E4F1E7] via-[#F8F7F1] to-[#E4F1E7]/80 p-6 text-center ${className}`}
      >
        <HeartPulse className="h-9 w-9 text-[#214C38]" />
        <p className="mt-2 font-editorial text-base font-semibold text-[#214C38]">Maruti Dreamkits</p>
        <p className="mt-1 text-xs text-[#4C5D53]">{alt}</p>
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

/* ============================================================================
   1. HERO ANIMATED VISUAL SHOWCASE (Male + Female Nurses + Live Flow Strip)
============================================================================ */
export function HeroVisualShowcase() {
  const reduced = useReducedMotion();
  const [activeSlide, setActiveSlide] = useState(0);

  const slides = [
    {
      label: '1. Create Profile',
      caption: 'Upload docs once on mobile',
      icon: Smartphone,
      photo: IMG_MALE_MOBILE,
      alt: 'Indian male nurse smiling while updating his profile on mobile',
    },
    {
      label: '2. Match Homecare Shifts',
      caption: 'Day, night & live-in duties near you',
      icon: BriefcaseMedical,
      photo: IMG_MALE_ELDERLY,
      alt: 'Indian male homecare nurse checking blood pressure for an elderly patient',
    },
    {
      label: '3. Care & Get Rewarded',
      caption: 'Team support, learning & rewards',
      icon: Trophy,
      photo: IMG_FEMALE_VITALS,
      alt: 'Indian female nurse smiling while taking vitals for a senior woman at home',
    },
  ];

  useEffect(() => {
    if (reduced) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [reduced, slides.length]);

  const current = slides[activeSlide];

  return (
    <div className="relative flex h-full flex-col gap-3">
      {/* Main Photo Stage with Smooth Crossfade */}
      <div className="relative overflow-hidden rounded-[28px] border border-[#DCE6DE] bg-[#E4F1E7] aspect-[4/3] lg:aspect-auto lg:min-h-[390px] lg:flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.label}
            initial={reduced ? false : { opacity: 0.2, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0.2 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="h-full w-full"
          >
            <SafePhoto src={current.photo} alt={current.alt} className="h-full w-full object-cover object-center" />
          </motion.div>
        </AnimatePresence>

        {/* Bottom Contrast Scrim + Active Step Visual Caption */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#163325]/90 via-[#163325]/45 to-transparent p-5 pt-16 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/95 text-[#214C38]">
              <current.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">{current.label}</p>
              <p className="text-xs text-[#E4F1E7]">{current.caption}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive 3-Step Visual Selector Strip */}
      <div className="grid grid-cols-3 gap-2">
        {slides.map((item, idx) => {
          const Icon = item.icon;
          const isActive = idx === activeSlide;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => setActiveSlide(idx)}
              className={`group relative overflow-hidden rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                isActive
                  ? 'border-[#214C38] bg-[#214C38] text-white'
                  : 'border-[#DCE6DE] bg-white text-[#29332D] hover:border-[#8EAA91]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#E4F1E7]' : 'text-[#214C38]'}`} />
                <span className="truncate text-xs font-bold">{item.label}</span>
              </div>
              {isActive && !reduced && (
                <motion.div
                  layoutId="hero-slide-progress"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 3.5, ease: 'linear' }}
                  style={{ transformOrigin: '0% 50%' }}
                  className="absolute inset-x-0 bottom-0 h-1 bg-[#8EAA91]"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   2. GRAPHICAL COMPARISON INFOGRAPHIC: OLD WAY vs MARUTI DREAMKITS HUB
============================================================================ */
export function OldVsNewInfographic() {
  const reduced = useReducedMotion();
  const [view, setView] = useState<'both' | 'old' | 'new'>('both');

  const oldPainNodes = [
    { icon: PhoneMissed, label: 'Random Calls', sub: 'Unverified leads' },
    { icon: FileWarning, label: 'Resending Docs', sub: 'Again & again' },
    { icon: MessageSquareOff, label: 'No Updates', sub: 'Left guessing' },
    { icon: AlertCircle, label: 'Zero Rewards', sub: 'No career record' },
  ];

  const newHubNodes = [
    { icon: FileCheck2, label: '1 Digital Profile', sub: 'Upload docs once' },
    { icon: MapPin, label: 'Matched Shifts', sub: 'Fits your skills' },
    { icon: Headphones, label: 'Human Support', sub: 'Guided onboarding' },
    { icon: Gift, label: 'DreamCare Rewards', sub: 'Bi-monthly points' },
  ];

  return (
    <div className="space-y-6">
      {/* Interactive Mode Switcher (Mobile + Desktop) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#214C38]">Why Switch?</p>
          <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#29332D] sm:text-4xl [text-wrap:balance]">
            Informal Searching vs. One Organised Network.
          </h2>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl border border-[#DCE6DE] bg-white p-1">
          {(
            [
              { id: 'both', label: 'Side by Side' },
              { id: 'old', label: 'Old Way' },
              { id: 'new', label: 'Dreamkits Way' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                view === tab.id ? 'bg-[#214C38] text-white' : 'text-[#4C5D53] hover:text-[#29332D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Side-by-Side Visual Infographic Cards */}
      <div className={`grid grid-cols-1 gap-6 ${view === 'both' ? 'lg:grid-cols-2' : 'max-w-3xl mx-auto'}`}>
        {/* LEFT GRAPHIC: SCATTERED / INFORMAL PROCESS */}
        {(view === 'both' || view === 'old') && (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col justify-between rounded-[26px] border border-[#DCE6DE] bg-white p-6 sm:p-7"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#5A6C62]">Traditional Informal Way</p>
                <h3 className="mt-0.5 font-editorial text-2xl font-semibold text-[#29332D]">
                  Scattered &amp; Stressful
                </h3>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F8F7F1] text-[#5A6C62] border border-[#DCE6DE]">
                <AlertCircle className="h-5 w-5" />
              </span>
            </div>

            {/* Custom SVG Tangled Chaos Graphic */}
            <div className="relative my-5 overflow-hidden rounded-2xl border border-dashed border-[#CBD6CE] bg-[#F8F7F1] p-4">
              <svg viewBox="0 0 420 150" className="h-32 w-full sm:h-36" aria-hidden="true">
                {/* Tangled broken dashed lines */}
                <path
                  d="M40 35 C 120 120, 160 15, 220 85 S 330 20, 380 115"
                  fill="none"
                  stroke="#B6C4BA"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                />
                <path
                  d="M45 120 C 130 35, 200 135, 275 45 S 350 110, 385 35"
                  fill="none"
                  stroke="#CBD6CE"
                  strokeWidth="2"
                  strokeDasharray="4 6"
                />
                {/* Disconnected question circles */}
                <g transform="translate(55, 42)">
                  <circle r="22" fill="#FFFFFF" stroke="#CBD6CE" strokeWidth="2" />
                  <text x="0" y="5" textAnchor="middle" fill="#5A6C62" fontSize="13" fontWeight="700">?</text>
                </g>
                <g transform="translate(210, 75)">
                  <circle r="26" fill="#FFFFFF" stroke="#B6C4BA" strokeWidth="2" strokeDasharray="4 3" />
                  <text x="0" y="4" textAnchor="middle" fill="#5A6C62" fontSize="10" fontWeight="700">NO HUB</text>
                </g>
                <g transform="translate(362, 42)">
                  <circle r="20" fill="#FFFFFF" stroke="#CBD6CE" strokeWidth="2" />
                  <text x="0" y="5" textAnchor="middle" fill="#5A6C62" fontSize="13" fontWeight="700">!</text>
                </g>
                <g transform="translate(348, 112)">
                  <circle r="18" fill="#FFFFFF" stroke="#CBD6CE" strokeWidth="2" />
                  <text x="0" y="5" textAnchor="middle" fill="#5A6C62" fontSize="12" fontWeight="700">✕</text>
                </g>
                <g transform="translate(86, 114)">
                  <circle r="18" fill="#FFFFFF" stroke="#CBD6CE" strokeWidth="2" />
                  <text x="0" y="5" textAnchor="middle" fill="#5A6C62" fontSize="12" fontWeight="700">...</text>
                </g>
              </svg>
            </div>

            {/* 4 Ultra-Short Visual Icon Tiles */}
            <div className="grid grid-cols-2 gap-3">
              {oldPainNodes.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="flex items-center gap-3 rounded-xl border border-[#EDF2EE] bg-[#F8F7F1] p-3"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#5A6C62] border border-[#DCE6DE]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#29332D]">{item.label}</p>
                      <p className="truncate text-[11px] text-[#5A6C62]">{item.sub}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* RIGHT GRAPHIC: ANIMATED MARUTI DREAMKITS CONNECTED HUB */}
        {(view === 'both' || view === 'new') && (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="flex flex-col justify-between rounded-[26px] border border-[#214C38]/25 bg-[#E4F1E7]/75 p-6 sm:p-7"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#214C38]">With Maruti Dreamkits</p>
                <h3 className="mt-0.5 font-editorial text-2xl font-semibold text-[#214C38]">
                  One Connected Career Hub
                </h3>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#214C38] text-white">
                <ShieldCheck className="h-5 w-5" />
              </span>
            </div>

            {/* Custom Animated SVG Hub-and-Spoke Flow Diagram */}
            <div className="relative my-5 overflow-hidden rounded-2xl border border-[#214C38]/15 bg-white p-4">
              <svg viewBox="0 0 420 150" className="h-32 w-full sm:h-36" aria-hidden="true">
                {/* Clean curved flow lines from Center Hub to 4 Corners */}
                <path d="M210 75 Q 130 35, 68 38" fill="none" stroke="#8EAA91" strokeWidth="2.5" />
                <path d="M210 75 Q 130 115, 68 112" fill="none" stroke="#8EAA91" strokeWidth="2.5" />
                <path d="M210 75 Q 290 35, 352 38" fill="none" stroke="#8EAA91" strokeWidth="2.5" />
                <path d="M210 75 Q 290 115, 352 112" fill="none" stroke="#8EAA91" strokeWidth="2.5" />

                {/* Animated travelling signal pulses along the paths */}
                {!reduced && (
                  <>
                    <motion.circle
                      r="4"
                      fill="#214C38"
                      initial={{ cx: 210, cy: 75, opacity: 1 }}
                      animate={{ cx: [210, 68], cy: [75, 38], opacity: [1, 0.2] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    />
                    <motion.circle
                      r="4"
                      fill="#214C38"
                      initial={{ cx: 210, cy: 75, opacity: 1 }}
                      animate={{ cx: [210, 352], cy: [75, 38], opacity: [1, 0.2] }}
                      transition={{ duration: 2.2, delay: 0.55, repeat: Infinity, ease: 'easeInOut' }}
                    />
                    <motion.circle
                      r="4"
                      fill="#214C38"
                      initial={{ cx: 210, cy: 75, opacity: 1 }}
                      animate={{ cx: [210, 68], cy: [75, 112], opacity: [1, 0.2] }}
                      transition={{ duration: 2.2, delay: 1.1, repeat: Infinity, ease: 'easeInOut' }}
                    />
                    <motion.circle
                      r="4"
                      fill="#214C38"
                      initial={{ cx: 210, cy: 75, opacity: 1 }}
                      animate={{ cx: [210, 352], cy: [75, 112], opacity: [1, 0.2] }}
                      transition={{ duration: 2.2, delay: 1.65, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  </>
                )}

                {/* 4 Connected Outcome Nodes */}
                {[
                  { x: 68, y: 38, text: 'PROFILE' },
                  { x: 68, y: 112, text: 'SUPPORT' },
                  { x: 352, y: 38, text: 'SHIFTS' },
                  { x: 352, y: 112, text: 'REWARDS' },
                ].map((node) => (
                  <g key={node.text} transform={`translate(${node.x}, ${node.y})`}>
                    <rect x="-42" y="-15" width="84" height="30" rx="15" fill="#E4F1E7" stroke="#214C38" strokeWidth="1.5" />
                    <text x="0" y="4" textAnchor="middle" fill="#214C38" fontSize="10" fontWeight="700">
                      {node.text}
                    </text>
                  </g>
                ))}

                {/* Center Nurse Hub with gentle breathing ring */}
                {!reduced && (
                  <motion.circle
                    cx="210"
                    cy="75"
                    r="36"
                    fill="none"
                    stroke="#8EAA91"
                    strokeWidth="2"
                    animate={{ scale: [1, 1.16, 1], opacity: [0.65, 0.15, 0.65] }}
                    transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                    style={{ transformOrigin: '210px 75px' }}
                  />
                )}
                <circle cx="210" cy="75" r="30" fill="#214C38" />
                <text x="210" y="72" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
                  NURSE
                </text>
                <text x="210" y="85" textAnchor="middle" fill="#E4F1E7" fontSize="9" fontWeight="600">
                  PORTAL
                </text>
              </svg>
            </div>

            {/* 4 Ultra-Short Visual Advantage Tiles */}
            <div className="grid grid-cols-2 gap-3">
              {newHubNodes.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="flex items-center gap-3 rounded-xl border border-[#214C38]/15 bg-white p-3"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#214C38] text-white">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#29332D]">{item.label}</p>
                      <p className="truncate text-[11px] text-[#4C5D53]">{item.sub}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   3. GRAPHICAL ANIMATED 4-STEP ROADMAP INFOGRAPHIC
============================================================================ */
export function FourStepJourneyInfographic({
  registerHref,
  isLoggedIn,
}: {
  registerHref: string;
  isLoggedIn: boolean;
}) {
  const reduced = useReducedMotion();
  const [activeStep, setActiveStep] = useState(0);
  const [userInteracted, setUserInteracted] = useState(false);

  const steps = [
    {
      num: '01',
      title: 'Register',
      short: 'Sign up with mobile OTP in 1 min',
      icon: Smartphone,
      badge: 'Free',
      graphic: (
        <div className="mx-auto flex h-24 w-full max-w-[170px] flex-col justify-between rounded-2xl border border-[#DCE6DE] bg-white p-3 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="h-2 w-10 rounded-full bg-[#E4F1E7]" />
            <Smartphone className="h-4 w-4 text-[#214C38]" />
          </div>
          <div className="flex justify-center gap-1.5">
            {['4', '8', '2', '9'].map((digit) => (
              <span
                key={digit}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E4F1E7] font-mono text-xs font-bold text-[#214C38]"
              >
                {digit}
              </span>
            ))}
          </div>
          <div className="h-2 w-full rounded-full bg-[#214C38]" />
        </div>
      ),
    },
    {
      num: '02',
      title: 'Build Profile',
      short: 'Add skills, shift choice & 2 basic docs',
      icon: ClipboardList,
      badge: 'Once Only',
      graphic: (
        <div className="mx-auto flex h-24 w-full max-w-[170px] flex-col justify-between rounded-2xl border border-[#DCE6DE] bg-white p-3 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#214C38] text-[10px] font-bold text-white">
              RN
            </span>
            <div className="flex-1 space-y-1">
              <div className="h-2 w-16 rounded-full bg-[#29332D]/80" />
              <div className="h-1.5 w-12 rounded-full bg-[#8EAA91]" />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-semibold text-[#214C38]">
              <span>Photo ID</span>
              <Check className="h-3 w-3" />
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E4F1E7]">
              <div className="h-full w-4/5 rounded-full bg-[#214C38]" />
            </div>
          </div>
        </div>
      ),
    },
    {
      num: '03',
      title: 'Get Approved',
      short: 'Quick review by our team for trust',
      icon: ShieldCheck,
      badge: 'Verified',
      graphic: (
        <div className="mx-auto flex h-24 w-full max-w-[170px] flex-col items-center justify-center rounded-2xl border border-[#214C38]/25 bg-[#E4F1E7]/70 p-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#214C38] text-white">
            <UserCheck className="h-6 w-6" />
          </div>
          <span className="mt-2 text-[11px] font-bold text-[#214C38]">Profile Approved</span>
        </div>
      ),
    },
    {
      num: '04',
      title: 'Pick Duties',
      short: 'Apply to matched shifts near you',
      icon: BriefcaseMedical,
      badge: 'Start Work',
      graphic: (
        <div className="mx-auto flex h-24 w-full max-w-[170px] flex-col justify-between rounded-2xl border border-[#DCE6DE] bg-white p-3 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#214C38]">
              <MapPin className="h-3 w-3" /> Nearby
            </span>
            <span className="text-[10px] font-bold text-[#4C5D53]">12h Day</span>
          </div>
          <div className="space-y-1">
            <div className="h-2 w-24 rounded-full bg-[#29332D]/80" />
            <div className="h-1.5 w-16 rounded-full bg-[#8EAA91]" />
          </div>
          <div className="flex items-center justify-center rounded-lg bg-[#214C38] py-1 text-[10px] font-bold text-white">
            Apply in 1 Tap
          </div>
        </div>
      ),
    },
  ];

  useEffect(() => {
    if (reduced || userInteracted) return;
    const t = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % steps.length);
    }, 3000);
    return () => window.clearInterval(t);
  }, [reduced, userInteracted, steps.length]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-semibold text-[#214C38]">How It Works</p>
          <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#29332D] sm:text-4xl [text-wrap:balance]">
            Four Visual Steps from Sign-Up to Duty.
          </h2>
        </div>

        <Link
          href={registerHref}
          className="inline-flex h-11 w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#214C38] px-6 text-sm font-bold text-white transition-colors hover:bg-[#193A2B]"
        >
          {isLoggedIn ? 'Open My Portal' : 'Start Step 01 Free'}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Connected Animated Horizontal Progress Track (Desktop) */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[58px] right-12 left-12 hidden h-1 rounded-full bg-[#E4F1E7] lg:block"
        >
          <motion.div
            className="h-full rounded-full bg-[#214C38]"
            animate={{ width: `${(activeStep / (steps.length - 1)) * 100}%` }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, idx) => {
            const isActive = idx === activeStep;
            const isDone = idx < activeStep;
            const Icon = step.icon;
            return (
              <motion.button
                key={step.num}
                type="button"
                onClick={() => {
                  setUserInteracted(true);
                  setActiveStep(idx);
                }}
                whileHover={reduced ? undefined : { y: -4 }}
                transition={{ duration: 0.18 }}
                className={`relative flex flex-col items-center rounded-[24px] border p-5 text-center transition-all cursor-pointer ${
                  isActive
                    ? 'border-[#214C38] bg-[#E4F1E7]/70 shadow-sm'
                    : 'border-[#DCE6DE] bg-[#F8F7F1] hover:border-[#8EAA91] hover:bg-white'
                }`}
              >
                {/* Step Number Emblem on the Connector Line */}
                <div className="relative z-10 flex items-center gap-2">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-full font-mono text-sm font-bold tabular-nums transition-colors ${
                      isActive || isDone
                        ? 'bg-[#214C38] text-white'
                        : 'border-2 border-[#8EAA91] bg-white text-[#214C38]'
                    }`}
                  >
                    {isDone ? <Check className="h-5 w-5" /> : step.num}
                  </span>
                </div>

                {/* Illustrated Mini-Screen Graphic */}
                <div className="mt-4 w-full">{step.graphic}</div>

                {/* Concise Title + 1-Line Caption */}
                <div className="mt-4 flex items-center gap-1.5">
                  <Icon className="h-4 w-4 text-[#214C38]" />
                  <h3 className="text-base font-bold text-[#29332D]">{step.title}</h3>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#4C5D53]">{step.short}</p>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. HAPPENING INTERACTIVE DREAMCARE REWARDS SHOWCASE (Zero Blog Blocks!)
============================================================================ */
export function DreamCareRewardsShowcase({
  isNurseLoggedIn,
  onOpenRewardsInfo,
}: {
  isNurseLoggedIn: boolean;
  onOpenRewardsInfo: () => void;
}) {
  const reduced = useReducedMotion();
  const [selectedAction, setSelectedAction] = useState(0);

  const earnActions = [
    {
      id: 'shifts',
      label: 'Complete Duties',
      short: 'Punctual shifts & handovers',
      icon: CheckCircle2,
      meter: 82,
      sparkText: 'Steady Shift Points',
    },
    {
      id: 'learn',
      label: 'Quick Learning',
      short: 'Finish 5-min care guides',
      icon: BookOpen,
      meter: 64,
      sparkText: 'Skill Growth Points',
    },
    {
      id: 'refer',
      label: 'Refer a Nurse',
      short: 'Invite verified nurse friends',
      icon: Share2,
      meter: 94,
      sparkText: 'Community Referral Boost',
    },
    {
      id: 'excellence',
      label: 'Care Excellence',
      short: 'Great care & charting discipline',
      icon: Star,
      meter: 76,
      sparkText: 'Recognition Spotlight',
    },
  ];

  const active = earnActions[selectedAction];

  return (
    <div className="overflow-hidden rounded-[30px] border border-[#214C38]/20 bg-[#214C38] text-white">
      <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
        {/* Left: Real Celebration Photo + Crisp Happening Headline */}
        <div className="relative flex flex-col justify-between p-6 sm:p-8 lg:col-span-5 lg:p-10">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#E4F1E7]">
              <Trophy className="h-4 w-4" />
              <span>DreamCare Rewards · Every 2 Months</span>
            </div>

            <h2 className="mt-3 font-editorial text-3xl font-semibold leading-tight text-white sm:text-4xl [text-wrap:balance]">
              Work. Learn. Refer. Get Celebrated.
            </h2>

            <p className="mt-2.5 text-sm leading-relaxed text-[#E4F1E7]/90">
              Every great shift, quick lesson, and nurse referral adds up inside your bi-monthly DreamCare Rewards cycle.
            </p>
          </div>

          <div className="mt-6 overflow-hidden rounded-2xl border border-white/15">
            <SafePhoto
              src={IMG_CELEBRATION}
              alt="Male and female Indian nurses smiling proudly together"
              className="aspect-[16/10] w-full object-cover object-top"
            />
          </div>

          <div className="mt-6">
            {isNurseLoggedIn ? (
              <Link
                href="/nurse/rewards"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-sm font-bold text-[#214C38] transition-colors hover:bg-[#E4F1E7]"
              >
                Explore Rewards
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={onOpenRewardsInfo}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-sm font-bold text-[#214C38] transition-colors hover:bg-[#E4F1E7] cursor-pointer"
              >
                Explore Rewards
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Interactive Animated Rewards Loop Infographic */}
        <div className="flex flex-col justify-between bg-[#F8F7F1] p-6 text-[#29332D] sm:p-8 lg:col-span-7 lg:p-10">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#214C38]">Tap Any Activity to See How Rewards Build</p>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#214C38]">
                <Sparkles className="h-3.5 w-3.5" /> Interactive
              </span>
            </div>

            {/* 4 Tactile Visual Action Cards */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              {earnActions.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = idx === selectedAction;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={reduced ? undefined : { scale: 0.97 }}
                    onClick={() => setSelectedAction(idx)}
                    className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#214C38] bg-[#E4F1E7] shadow-xs'
                        : 'border-[#DCE6DE] bg-white hover:border-[#8EAA91]'
                    }`}
                  >
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                        isSelected ? 'bg-[#214C38] text-white' : 'bg-[#E4F1E7] text-[#214C38]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <p className="mt-3 text-sm font-bold text-[#29332D]">{item.label}</p>
                    <p className="mt-0.5 text-xs text-[#4C5D53]">{item.short}</p>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Animated Live Visual Reward Cycle Bar */}
          <div className="mt-6 rounded-2xl border border-[#DCE6DE] bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <motion.span
                  key={active.id}
                  initial={reduced ? false : { scale: 0.75, rotate: -10 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                  className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#214C38] text-white"
                >
                  <Award className="h-6 w-6" />
                </motion.span>
                <div>
                  <p className="text-sm font-bold text-[#29332D]">{active.sparkText}</p>
                  <p className="text-xs text-[#4C5D53]">
                    Points collect automatically inside your 2-month cycle
                  </p>
                </div>
              </div>
              <Gift className="hidden h-7 w-7 text-[#214C38] sm:block" />
            </div>

            {/* Animated Visual Flow Bar */}
            <div className="mt-4">
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#E4F1E7]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#214C38] to-[#8EAA91]"
                  initial={false}
                  animate={{ width: `${active.meter}%` }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-[#4C5D53]">
                <span className="inline-flex items-center gap-1 text-[#214C38]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Activity
                </span>
                <span aria-hidden="true">→</span>
                <span className="inline-flex items-center gap-1 text-[#214C38]">
                  <Star className="h-3.5 w-3.5" /> Earn Points
                </span>
                <span aria-hidden="true">→</span>
                <span className="inline-flex items-center gap-1 text-[#214C38]">
                  <Trophy className="h-3.5 w-3.5" /> Bi-Monthly Rewards
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
