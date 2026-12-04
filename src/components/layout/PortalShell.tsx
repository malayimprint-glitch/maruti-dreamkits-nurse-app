import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import {
  ArrowRight,
  Award,
  Bell,
  BriefcaseMedical,
  Building2,
  ClipboardCheck,
  Compass,
  ExternalLink,
  FileCheck2,
  FileText,
  HeartPulse,
  HelpCircle,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Send,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';

function GmpQuotaBanner() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  if (!quotaExceeded) return null;

  return (
    <div
      role="alert"
      className="sticky top-0 z-50 flex items-center justify-between gap-4 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900 sm:text-sm"
    >
      <span>
        Google Maps demo quota exceeded. Add your own Google Maps Platform API key to continue.{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline hover:text-amber-950"
        >
          How to fix
        </a>
      </span>
      <button
        type="button"
        onClick={() => setQuotaExceeded(false)}
        aria-label="Dismiss Google Maps quota warning"
        className="shrink-0 rounded p-1 text-amber-800 hover:bg-amber-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();
  return (
    <div
      className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-100/80 p-0.5 text-xs font-semibold"
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`rounded-full whitespace-nowrap transition-colors ${compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1'} ${
          lang === 'en' ? 'bg-white text-[#145DA0] shadow-xs' : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('hi')}
        className={`rounded-full whitespace-nowrap transition-colors ${compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1'} ${
          lang === 'hi' ? 'bg-white text-[#145DA0] shadow-xs' : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        हिंदी
      </button>
    </div>
  );
}

export function BrandMark() {
  return (
    <Link href="/" className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap focus:outline-none">
      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#145DA0] text-white sm:h-9 sm:w-9">
        <Stethoscope className="h-4 w-4 sm:h-5 sm:w-5" />
      </div>
      <span className="font-display text-base font-extrabold tracking-tight text-[#172B4D] sm:text-lg">
        Maruti Dreamkits
      </span>
    </Link>
  );
}

export function PublicShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user } = useAuth();
  const { tr } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isStaff = user?.role === 'admin' || user?.role === 'clinical_reviewer';
  const portalHref = user ? (isStaff ? '/admin/dashboard' : '/nurse/dashboard') : '/register';

  const desktopNav = [
    { href: '/', label: tr('Home', 'होम') },
    { href: '/how-it-works', label: tr('How It Works', 'कैसे काम करता है') },
    { href: '/homecare-services', label: tr('Care Specialties', 'केयर सेवाएं') },
    { href: '/documents-required', label: tr('Verification', 'सत्यापन') },
    { href: '/dreamcare-os', label: tr('For Agencies', 'एजेंसियों के लिए') },
    { href: '/about', label: tr('About Us', 'हमारे बारे में') },
    { href: '/contact', label: tr('Contact / Help', 'संपर्क / सहायता') },
  ];

  const isActive = (href: string) => (href === '/' ? location === '/' : location === href || location.startsWith(`${href}/`));

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <GmpQuotaBanner />

      {/* Agency Ecosystem Utility Banner */}
      <div className="border-b border-slate-800/15 bg-[#172B4D] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 truncate">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-[#5EEAD4]" />
            <span className="truncate font-medium text-slate-200">
              {tr('Are you a Homecare Agency?', 'क्या आप एक होमकेयर एजेंसी हैं?')}
            </span>
          </div>
          <Link
            href="/dreamcare-os"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-bold text-[#5EEAD4] transition-colors hover:text-white"
          >
            {tr('Explore DreamCare OS', 'DreamCare OS देखें')}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Crisp Top Bar — Compact on Mobile (Onsurity-style), Structured Desktop Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:h-16 lg:gap-4 lg:px-8">
          <BrandMark />

          {/* Desktop Center Nav */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-4 xl:gap-5 lg:flex">
            {desktopNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 whitespace-nowrap text-[13px] font-semibold transition-colors ${
                  isActive(item.href)
                    ? 'text-[#145DA0]'
                    : 'text-[#4A5D75] hover:text-[#172B4D]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Desktop Right Actions — Prominent Login & Join as a Nurse */}
          <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
            <LanguageToggle compact />
            {!user && (
              <Link
                href="/login"
                className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-[#172B4D] transition-colors hover:bg-slate-50"
              >
                {tr('Login', 'लॉगिन')}
              </Link>
            )}
            <Link
              href={portalHref}
              className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-xl bg-[#145DA0] px-4 text-xs font-bold text-white transition-colors hover:bg-[#0F487D]"
            >
              {user
                ? user.role === 'admin'
                  ? tr('Admin Desk', 'एडमिन डेस्क')
                  : user.role === 'clinical_reviewer'
                    ? tr('Reviewer Desk', 'समीक्षक डेस्क')
                    : tr('My Portal', 'मेरा पोर्टल')
                : tr('Join as a Nurse', 'नर्स के रूप में जुड़ें')}
            </Link>
          </div>

          {/* Mobile & Tablet Top-Right Compact Thumb Actions */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <LanguageToggle compact />
            <Link
              href={user ? portalHref : '/login'}
              aria-label={user ? 'Open Portal' : 'Login'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[#172B4D] active:scale-95"
            >
              <UserRound className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-[#172B4D] active:scale-95"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Menu Drawer (Exposes all Ecosystem Destinations cleanly) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div
            className="flex-1 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="flex w-[300px] max-w-[86vw] flex-col border-l border-slate-200 bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <span className="font-display text-sm font-extrabold text-[#172B4D]">Maruti Dreamkits</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto p-3">
              {desktopNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    isActive(item.href)
                      ? 'bg-[#EDF4FF] text-[#145DA0]'
                      : 'text-[#172B4D] hover:bg-slate-50'
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </Link>
              ))}

              <div className="mt-4 rounded-2xl bg-[#172B4D] p-4 text-white">
                <p className="text-[11px] font-semibold text-teal-300">Are you a Homecare Agency?</p>
                <p className="mt-1 text-xs text-slate-200">
                  Manage nurses, care plans, vitals, and operations with DreamCare OS.
                </p>
                <Link
                  href="/dreamcare-os"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-white text-xs font-bold text-[#172B4D]"
                >
                  Explore DreamCare OS
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 p-4">
              <Link
                href={portalHref}
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-10 w-full items-center justify-center rounded-xl bg-[#145DA0] text-xs font-bold text-white"
              >
                {user ? tr('Open Portal', 'पोर्टल खोलें') : tr('Join as a Nurse', 'नर्स के रूप में जुड़ें')}
              </Link>
              {!user && (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-10 w-full items-center justify-center rounded-xl border border-slate-300 text-xs font-bold text-[#172B4D]"
                >
                  {tr('Login', 'लॉगिन')}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 pb-24 md:pb-0">{children}</main>

      {/* Ecosystem 3-Audience Footer */}
      <footer className="border-t border-slate-200 bg-white pb-24 md:pb-0">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="space-y-3 md:col-span-4">
              <BrandMark />
              <p className="max-w-xs text-xs leading-relaxed text-[#4A5D75]">
                {tr(
                  'Connecting verified nurses, families seeking trusted homecare, and homecare agencies powered by DreamCare OS.',
                  'सत्यापित नर्सों, परिवारों और होमकेयर एजेंसियों को जोड़ने वाला मारुति ड्रीमकिट्स इकोसिस्टम।'
                )}
              </p>
              <a
                href="https://marutidreamkits.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#145DA0] hover:underline"
              >
                marutidreamkits.com
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:col-span-8">
              <div>
                <h3 className="font-display text-xs font-extrabold tracking-wider text-[#172B4D] uppercase">
                  For Nurses
                </h3>
                <ul className="mt-3 space-y-2 text-xs font-medium text-[#4A5D75]">
                  <li>
                    <Link href="/register" className="hover:text-[#145DA0]">
                      Join as a Nurse
                    </Link>
                  </li>
                  <li>
                    <Link href="/how-it-works" className="hover:text-[#145DA0]">
                      How It Works
                    </Link>
                  </li>
                  <li>
                    <Link href="/documents-required" className="hover:text-[#145DA0]">
                      Verification
                    </Link>
                  </li>
                  <li>
                    <Link href="/login" className="hover:text-[#145DA0]">
                      Login
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-display text-xs font-extrabold tracking-wider text-[#172B4D] uppercase">
                  For Families
                </h3>
                <ul className="mt-3 space-y-2 text-xs font-medium text-[#4A5D75]">
                  <li>
                    <Link href="/homecare-services" className="hover:text-[#145DA0]">
                      Homecare Services
                    </Link>
                  </li>
                  <li>
                    <Link href="/homecare-services" className="hover:text-[#145DA0]">
                      Care Specialties
                    </Link>
                  </li>
                  <li>
                    <Link href="/homecare-services#care-enquiry" className="hover:text-[#145DA0]">
                      Submit Care Enquiry
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <h3 className="font-display text-xs font-extrabold tracking-wider text-[#172B4D] uppercase">
                  For Agencies
                </h3>
                <ul className="mt-3 space-y-2 text-xs font-medium text-[#4A5D75]">
                  <li>
                    <Link href="/dreamcare-os" className="hover:text-[#145DA0]">
                      DreamCare OS
                    </Link>
                  </li>
                  <li>
                    <Link href="/dreamcare-os#features" className="hover:text-[#145DA0]">
                      Platform Features
                    </Link>
                  </li>
                  <li>
                    <Link href="/dreamcare-os#white-label" className="hover:text-[#145DA0]">
                      White-label Solutions
                    </Link>
                  </li>
                  <li>
                    <Link href="/dreamcare-os#demo-form" className="hover:text-[#145DA0]">
                      Request a Demo
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-slate-500">
              © {new Date().getFullYear()} Maruti Dreamkits · Home Healthcare Ecosystem
            </p>
            <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#4A5D75]">
              <Link href="/about" className="hover:text-[#145DA0]">
                About Us
              </Link>
              <Link href="/contact" className="hover:text-[#145DA0]">
                Contact
              </Link>
              <Link href="/privacy" className="hover:text-[#145DA0]">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-[#145DA0]">
                Terms of Use
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Onsurity / PharmEasy Style Fixed Mobile Thumb Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-1">
          <Link
            href="/"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isActive('/') ? 'text-[#145DA0]' : 'text-slate-500'
            }`}
          >
            <Home className="h-5 w-5" />
            <span>{tr('Home', 'होम')}</span>
          </Link>

          <Link
            href="/homecare-services"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isActive('/homecare-services') ? 'text-[#145DA0]' : 'text-slate-500'
            }`}
          >
            <HeartPulse className="h-5 w-5" />
            <span>{tr('Care', 'सेवाएं')}</span>
          </Link>

          {/* Raised Center Primary Action Button (Onsurity Signature) */}
          <Link
            href={portalHref}
            className="flex flex-col items-center justify-center"
            aria-label={user ? tr('Open Portal', 'पोर्टल खोलें') : tr('Join Free', 'जुड़ें')}
          >
            <span className="-mt-6 flex h-13 w-13 items-center justify-center rounded-full border-4 border-white bg-[#172B4D] text-white shadow-md transition-transform active:scale-95">
              {user ? <ShieldCheck className="h-6 w-6" /> : <UserPlus className="h-6 w-6" />}
            </span>
            <span className="mt-0.5 text-[10px] font-bold text-[#172B4D]">
              {user ? tr('Portal', 'पोर्टल') : tr('Join', 'जुड़ें')}
            </span>
          </Link>

          <Link
            href="/dreamcare-os"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isActive('/dreamcare-os') ? 'text-[#145DA0]' : 'text-slate-500'
            }`}
          >
            <Building2 className="h-5 w-5" />
            <span>{tr('Agencies', 'एजेंसी')}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-slate-500"
          >
            <Menu className="h-5 w-5" />
            <span>{tr('More', 'मेनू')}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { tr } = useLanguage();
  const [location, setLocation] = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isAdmin = user?.role === 'admin';
  const isClinicalReviewer = user?.role === 'clinical_reviewer';
  const isStaff = isAdmin || isClinicalReviewer;

  const nurseNav = [
    { href: '/nurse/dashboard', label: tr('Dashboard', 'डैशबोर्ड'), icon: LayoutDashboard },
    { href: '/nurse/profile', label: tr('My Profile', 'मेरी प्रोफ़ाइल'), icon: UserRound },
    { href: '/nurse/documents', label: tr('Documents', 'दस्तावेज़'), icon: FileText },
    { href: '/nurse/police-verification', label: tr('Police Check', 'पुलिस सत्यापन'), icon: ShieldCheck },
    { href: '/nurse/screening', label: tr('Safety Check', 'सुरक्षा जांच'), icon: ClipboardCheck },
    { href: '/nurse/review-submit', label: tr('Review & Submit', 'समीक्षा और सबमिट'), icon: Send },
    { href: '/nurse/verified-badge', label: tr('Get Verified Badge', 'वेरिफाइड बैज पाएं'), icon: Award },
    { href: '/nurse/duties', label: tr('Care Opportunities & Offers', 'केयर अवसर और ऑफर'), icon: BriefcaseMedical },
    { href: '/nurse/assignments', label: tr('My Duties & Care', 'मेरी ड्यूटी और केयर'), icon: Stethoscope },
    { href: '/nurse/community', label: tr('Nurse Community', 'नर्स कम्युनिटी'), icon: MessageSquare },
    { href: '/nurse/notifications', label: tr('Alerts', 'सूचनाएं'), icon: Bell },
    { href: '/nurse/help', label: tr('Help & Support', 'सहायता'), icon: HelpCircle },
  ];

  const adminNav = [
    { href: '/admin/dashboard', label: tr('Overview', 'ओवरव्यू'), icon: LayoutDashboard },
    { href: '/admin/applications', label: tr('Nurse Applications', 'नर्स आवेदन'), icon: Users },
    { href: '/admin/duties', label: tr('Match & Duties', 'मैचिंग और ड्यूटी'), icon: BriefcaseMedical },
    ...(isAdmin ? [{ href: '/admin/enquiries', label: tr('Enquiries', 'पूछताछ'), icon: Inbox }] : []),
    { href: '/admin/community', label: tr('Community', 'कम्युनिटी'), icon: MessageSquare },
  ];

  const nav = isStaff ? adminNav : nurseNav;
  const activeItem = nav.find((item) => location === item.href || location.startsWith(`${item.href}/`));
  const isRouteActive = (href: string) => location === href || location.startsWith(`${href}/`);

  const handleLogout = async () => {
    await logout();
    setLocation('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <BrandMark />
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close menu"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-slate-100 px-5 py-3.5">
        <p className="truncate text-sm font-bold text-[#172B4D]">{user?.full_name}</p>
        <p className="truncate text-xs text-slate-500">{user?.email}</p>
        <p className="mt-1 text-[11px] font-semibold text-[#1BA39C]">
          {isAdmin
            ? tr('Admin Desk', 'एडमिन डेस्क')
            : isClinicalReviewer
              ? tr('Clinical Reviewer', 'क्लिनिकल समीक्षक')
              : tr('Nurse Account', 'नर्स खाता')}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setDrawerOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? 'bg-[#E8F4FB] text-[#145DA0]'
                  : 'text-[#4A5D75] hover:bg-slate-100 hover:text-[#172B4D]'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#145DA0]' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1.5 border-t border-slate-200 p-3">
        <a
          href="https://marutidreamkits.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-[#4A5D75] hover:bg-slate-100"
        >
          <span>marutidreamkits.com</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" />
          {tr('Sign Out', 'साइन आउट')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8FA]">
      <GmpQuotaBanner />
      <div className="flex flex-1">
        <aside className="hidden w-[256px] shrink-0 border-r border-slate-200 lg:block">
          <div className="sticky top-0 h-screen">{sidebarContent}</div>
        </aside>

        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="w-[280px] max-w-[84vw] border-r border-slate-200 bg-white shadow-xl">
              {sidebarContent}
            </div>
            <div className="flex-1 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => setDrawerOpen(false)} />
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:h-16 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link href="/" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#145DA0] text-white lg:hidden">
                <Stethoscope className="h-4 w-4" />
              </Link>
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden font-semibold text-slate-400 sm:inline">
                  {isAdmin
                    ? tr('Admin', 'एडमिन')
                    : isClinicalReviewer
                      ? tr('Clinical Reviewer', 'क्लिनिकल समीक्षक')
                      : tr('Nurse', 'नर्स')}
                </span>
                <span className="hidden text-slate-300 sm:inline">/</span>
                <span className="truncate font-bold text-[#172B4D]">
                  {activeItem?.label ||
                    (location.includes('/assignments/')
                      ? tr('Care Workspace', 'केयर वर्कस्पेस')
                      : location.includes('/admin/applications/')
                        ? tr('Application Review', 'आवेदन समीक्षा')
                        : tr('Portal', 'पोर्टल'))}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <LanguageToggle compact />
              {!isStaff && (
                <Link
                  href="/nurse/documents"
                  className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#172B4D] hover:bg-slate-50 sm:inline-flex"
                >
                  <FileCheck2 className="h-3.5 w-3.5 text-[#1BA39C]" />
                  {tr('Docs', 'दस्तावेज़')}
                </Link>
              )}
              <Link
                href={isStaff ? '/admin/applications' : '/nurse/notifications'}
                aria-label={isStaff ? 'Applications queue' : 'Notifications'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-[#145DA0] hover:bg-slate-50 sm:w-auto sm:gap-1.5 sm:rounded-xl sm:px-3 sm:text-xs sm:font-semibold sm:text-[#172B4D]"
              >
                {isStaff ? <Users className="h-4 w-4 text-[#145DA0]" /> : <Bell className="h-4 w-4 text-[#145DA0]" />}
                <span className="hidden sm:inline">{isStaff ? tr('Queue', 'सूची') : tr('Alerts', 'अलर्ट')}</span>
              </Link>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-6 lg:pb-8">
            {children}
          </main>
        </div>
      </div>

      {/* Logged-In Mobile Thumb-First Bottom Navigation Bar (Onsurity-style) */}
      <nav
        aria-label="Workspace mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-1">
          {isStaff ? (
            <>
              <Link
                href="/admin/dashboard"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isRouteActive('/admin/dashboard') ? 'text-[#145DA0]' : 'text-slate-500'
                }`}
              >
                <LayoutDashboard className="h-5 w-5" />
                <span>{tr('Home', 'होम')}</span>
              </Link>
              <Link
                href="/admin/applications"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isRouteActive('/admin/applications') ? 'text-[#145DA0]' : 'text-slate-500'
                }`}
              >
                <Users className="h-5 w-5" />
                <span>{tr('Nurses', 'नर्स')}</span>
              </Link>
              <Link
                href="/admin/duties"
                className="flex flex-col items-center justify-center"
                aria-label={tr('Duties', 'ड्यूटी')}
              >
                <span className="-mt-6 flex h-13 w-13 items-center justify-center rounded-full border-4 border-white bg-[#172B4D] text-white shadow-md active:scale-95">
                  <BriefcaseMedical className="h-5 w-5" />
                </span>
                <span className="mt-0.5 text-[10px] font-bold text-[#172B4D]">
                  {tr('Duties', 'ड्यूटी')}
                </span>
              </Link>
              <Link
                href="/admin/community"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isRouteActive('/admin/community') ? 'text-[#145DA0]' : 'text-slate-500'
                }`}
              >
                <MessageSquare className="h-5 w-5" />
                <span>{tr('Feed', 'कम्युनिटी')}</span>
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-slate-500"
              >
                <Menu className="h-5 w-5" />
                <span>{tr('More', 'मेनू')}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/nurse/dashboard"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isRouteActive('/nurse/dashboard') ? 'text-[#145DA0]' : 'text-slate-500'
                }`}
              >
                <Home className="h-5 w-5" />
                <span>{tr('Home', 'होम')}</span>
              </Link>
              <Link
                href="/nurse/profile"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isRouteActive('/nurse/profile') ? 'text-[#145DA0]' : 'text-slate-500'
                }`}
              >
                <UserRound className="h-5 w-5" />
                <span>{tr('Profile', 'प्रोफ़ाइल')}</span>
              </Link>
              <Link
                href="/nurse/duties"
                className="flex flex-col items-center justify-center"
                aria-label={tr('Duties', 'ड्यूटी')}
              >
                <span className="-mt-6 flex h-13 w-13 items-center justify-center rounded-full border-4 border-white bg-[#172B4D] text-white shadow-md active:scale-95">
                  <BriefcaseMedical className="h-5 w-5" />
                </span>
                <span className="mt-0.5 text-[10px] font-bold text-[#172B4D]">{tr('Duties', 'ड्यूटी')}</span>
              </Link>
              <Link
                href="/nurse/documents"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isRouteActive('/nurse/documents') ? 'text-[#145DA0]' : 'text-slate-500'
                }`}
              >
                <FileText className="h-5 w-5" />
                <span>{tr('Docs', 'दस्तावेज़')}</span>
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-slate-500"
              >
                <Menu className="h-5 w-5" />
                <span>{tr('More', 'मेनू')}</span>
              </button>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}
