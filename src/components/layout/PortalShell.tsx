import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  BriefcaseMedical,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Compass,
  ExternalLink,
  FileCheck2,
  FileText,
  Gift,
  HeartPulse,
  HelpCircle,
  Home,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Network,
  Send,
  Share2,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { OfflineIndicator, PWAInstallButton } from '@/components/PWAControls';
import { useAuth } from '@/context/auth-context';
import { useLanguage } from '@/context/language-context';
import { ENABLE_EXTRAS } from '@/lib/features';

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
      className="inline-flex shrink-0 items-center rounded-full border border-[#E4DED3] bg-[#F3EDE4] p-0.5 text-xs font-semibold"
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`rounded-full whitespace-nowrap transition-colors cursor-pointer ${compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1'} ${
          lang === 'en' ? 'bg-white text-[#214C38] shadow-xs' : 'text-[#5A665F] hover:text-[#232B26]'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('hi')}
        className={`rounded-full whitespace-nowrap transition-colors cursor-pointer ${compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1'} ${
          lang === 'hi' ? 'bg-white text-[#214C38] shadow-xs' : 'text-[#5A665F] hover:text-[#232B26]'
        }`}
      >
        हिंदी
      </button>
    </div>
  );
}

export const PORTAL_LOGO_SRC = '/assets/aistudio/MD_Nurse_Heartbeat_Logo_450bf6e5.png';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex shrink-0 items-center whitespace-nowrap focus:outline-none">
      <img
        src={PORTAL_LOGO_SRC}
        alt="Maruti Dreamkits — MD Nurse"
        className={compact ? 'h-8 w-auto object-contain' : 'h-9 w-auto object-contain sm:h-10'}
      />
    </Link>
  );
}

export function PublicShell({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { user } = useAuth();
  const { tr } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isStaff = user?.role === 'admin' || user?.role === 'clinical_reviewer';
  const portalHref = user ? (isStaff ? '/admin/dashboard' : '/nurse/dashboard') : '/register';

  const handleSectionLink = (e: MouseEvent, _targetPath: string, hashId?: string) => {
    setMobileMenuOpen(false);
    if (!hashId) return;
    if (location === '/') {
      e.preventDefault();
      document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      e.preventDefault();
      setLocation('/');
      window.setTimeout(() => {
        document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  };

  const desktopNav = [
    { href: '/', label: tr('Home', 'होम'), hashId: undefined },
    { href: '/#how-it-works', label: tr('How It Works', 'प्रक्रिया'), hashId: 'how-it-works' },
    { href: '/#opportunities', label: tr('Opportunities', 'अवसर'), hashId: 'opportunities' },
    { href: '/#nurse-benefits', label: tr('Nurse Benefits', 'नर्स लाभ'), hashId: 'nurse-benefits' },
    ...(ENABLE_EXTRAS
      ? [{ href: '/#rewards-learning', label: tr('Rewards & Learning', 'रिवॉर्ड्स और लर्निंग'), hashId: 'rewards-learning' }]
      : [{ href: '/documents-required', label: tr('Documents', 'दस्तावेज़'), hashId: undefined }]),
  ];

  const drawerNav = [
    { href: '/', label: tr('Home', 'होम'), icon: Home, hashId: undefined },
    { href: '/#nurse-benefits', label: tr('Nurse Benefits', 'नर्स लाभ'), icon: Gift, hashId: 'nurse-benefits' },
    { href: '/#how-it-works', label: tr('How It Works', 'प्रक्रिया देखें'), icon: Compass, hashId: 'how-it-works' },
    { href: '/#opportunities', label: tr('Care Opportunities', 'देखभाल अवसर'), icon: HeartPulse, hashId: 'opportunities' },
    ...(ENABLE_EXTRAS
      ? [{ href: '/#rewards-learning', label: tr('Rewards & Learning', 'रिवॉर्ड्स और लर्निंग'), icon: BookOpen, hashId: 'rewards-learning' }]
      : []),
    { href: '/documents-required', label: tr('Documents & Verification', 'दस्तावेज़ और सत्यापन'), icon: FileText, hashId: undefined },
    { href: '/about', label: tr('About Maruti Dreamkits', 'हमारे बारे में'), icon: ShieldCheck, hashId: undefined },
    { href: '/contact', label: tr('Help & Contact', 'संपर्क / सहायता'), icon: HelpCircle, hashId: undefined },
    { href: '/privacy', label: tr('Privacy & DPDP Notice', 'गोपनीयता और DPDP'), icon: Lock, hashId: undefined },
  ];

  const isActive = (href: string) =>
    href === '/' ? location === '/' : !href.startsWith('/#') && (location === href || location.startsWith(`${href}/`));

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF9F5] text-[#232B26]">
      <OfflineIndicator />
      <GmpQuotaBanner />

      {/* Subtle Top Notice: Nurses-Only Portal + Homecare Redirect */}
      <div className="bg-[#214C38] px-4 py-2 text-center text-xs font-medium text-[#E4F1E7]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>
            {tr(
              'This portal is for Nurses only · Looking for homecare for your family?',
              'यह पोर्टल केवल नर्सों के लिए है · परिवार के लिए होमकेयर चाहिए?'
            )}
          </span>
          <a
            href="https://marutidreamkits.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-white underline underline-offset-4 hover:text-[#E4F1E7]"
          >
            {tr('Go to marutidreamkits.com', 'marutidreamkits.com पर जाएं')}
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Calm Hertility-Style Editorial Top Bar (Clean 3-Zone Contract) */}
      <header className="sticky top-0 z-40 border-b border-[#E8E2D7] bg-[#FBF9F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:h-[72px] lg:gap-8 lg:px-8">
          <BrandMark />

          {/* Zone 2: 5 Concise Single-Line Text Navigation Links */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
            {desktopNav.map((item) => (
              <Link
                key={item.href}
                href={item.hashId ? '/' : item.href}
                onClick={(e) => handleSectionLink(e, item.href, item.hashId)}
                className={`shrink-0 whitespace-nowrap text-sm font-medium transition-colors underline-offset-8 hover:underline ${
                  isActive(item.href)
                    ? 'font-semibold text-[#214C38] underline decoration-[#214C38]/60'
                    : 'text-[#4C5A52] hover:text-[#214C38]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Zone 3: Language Toggle, Login & Primary Register Now CTA */}
          <div className="hidden shrink-0 items-center gap-3.5 lg:flex">
            <LanguageToggle compact />
            {!user && (
              <Link
                href="/login"
                className="shrink-0 whitespace-nowrap text-sm font-semibold text-[#29332D] transition-colors hover:text-[#214C38]"
              >
                {tr('Login', 'लॉगिन')}
              </Link>
            )}
            <Link
              href={portalHref}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#214C38] px-5 text-sm font-semibold text-white transition-all hover:bg-[#193A2B] active:scale-[0.98]"
            >
              {user
                ? user.role === 'admin'
                  ? tr('Admin Desk', 'एडमिन डेस्क')
                  : user.role === 'clinical_reviewer'
                    ? tr('Reviewer Desk', 'समीक्षक डेस्क')
                    : tr('My Portal', 'मेरा पोर्टल')
                : tr('Register Now', 'अभी पंजीकरण करें')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Mobile Compact Top-Right Thumb Controls */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <LanguageToggle compact />
            <Link
              href={user ? portalHref : '/login'}
              aria-label={user ? 'Open Portal' : 'Sign in'}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E4DED3] bg-white text-[#214C38] active:scale-95"
            >
              <UserRound className="h-4.5 w-4.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Bottom-Sheet Menu Drawer (Thumb-friendly, Warm Editorial Surfaces) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#232B26]/45 backdrop-blur-[2px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full max-h-[86vh] overflow-y-auto rounded-t-3xl border-t border-[#E4DED3] bg-[#FBF9F5] p-5 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3.5 h-1.5 w-10 rounded-full bg-[#D5CEC2]" />

            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3.5">
              <div onClick={() => setMobileMenuOpen(false)}>
                <BrandMark compact />
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#4C5A52] border border-[#E4DED3]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="mt-4 space-y-1.5">
              {drawerNav.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.hashId ? '/' : item.href}
                    onClick={(e) => handleSectionLink(e, item.href, item.hashId)}
                    className={`flex min-h-[48px] items-center justify-between rounded-2xl px-3.5 py-2.5 text-[15px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#E4F1E7] text-[#214C38]'
                        : 'bg-white text-[#29332D] border border-[#EDE7DC] hover:bg-[#F3EDE4]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                          active ? 'bg-[#214C38] text-white' : 'bg-[#F3EDE4] text-[#214C38]'
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <span>{item.label}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#8B968F]" />
                  </Link>
                );
              })}
            </div>

            <div className="mt-5 space-y-2.5 border-t border-[#E8E2D7] pt-4">
              <Link
                href={portalHref}
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#214C38] text-sm font-bold text-white active:scale-[0.98]"
              >
                {user ? tr('Open My Portal', 'मेरा पोर्टल खोलें') : tr('Register Now', 'अभी पंजीकरण करें')}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-11 w-full items-center justify-center rounded-full border border-[#D5CEC2] bg-white text-sm font-semibold text-[#29332D]"
                >
                  {tr('Already Registered? Login', 'पहले से पंजीकृत हैं? लॉगिन')}
                </Link>
              )}
              <a
                href="https://marutidreamkits.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#F4EFE6] px-3 py-2 text-center text-xs font-semibold text-[#214C38] hover:bg-[#E4F1E7]"
              >
                {tr('Need homecare? Go to marutidreamkits.com', 'होमकेयर चाहिए? marutidreamkits.com पर जाएं')}
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 pb-24 md:pb-0">{children}</main>

      {/* Warm Editorial Footer (Strictly Nurses-Only + Homecare Redirect to marutidreamkits.com) */}
      <footer className="border-t border-[#E6E0D6] bg-[#F4EFE6] pb-24 md:pb-0">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="space-y-4 md:col-span-5">
              <BrandMark />
              <p className="max-w-sm text-sm leading-relaxed text-[#4C5A52]">
                {tr(
                  'Dedicated portal exclusively for Indian nurses & caregivers joining Maruti Dreamkits. For homecare requirements, families should visit marutidreamkits.com.',
                  'मारुति ड्रीमकिट्स से जुड़ने वाली भारतीय नर्सों के लिए समर्पित पोर्टल। परिवार की होमकेयर ज़रूरतों के लिए marutidreamkits.com पर जाएं।'
                )}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <a
                  href="https://marutidreamkits.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#214C38] underline-offset-4 hover:underline"
                >
                  marutidreamkits.com
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <PWAInstallButton compact />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
              <div>
                <h3 className="text-sm font-bold text-[#232B26]">
                  {tr('For Nurses', 'नर्सों के लिए')}
                </h3>
                <ul className="mt-3.5 space-y-2.5 text-sm text-[#4C5A52]">
                  <li>
                    <Link href="/register" className="hover:text-[#214C38]">
                      {tr('Join as a Nurse', 'निःशुल्क जुड़ें')}
                    </Link>
                  </li>
                  <li>
                    <Link href="/how-it-works" className="hover:text-[#214C38]">
                      {tr('How It Works', 'प्रक्रिया देखें')}
                    </Link>
                  </li>
                  <li>
                    <Link href="/homecare-services" className="hover:text-[#214C38]">
                      {tr('Care Specialties', 'देखभाल श्रेणियां')}
                    </Link>
                  </li>
                  <li>
                    <Link href="/documents-required" className="hover:text-[#214C38]">
                      {tr('Documents Checklist', 'दस्तावेज़ सूची')}
                    </Link>
                  </li>
                  <li>
                    <Link href="/login" className="hover:text-[#214C38]">
                      {tr('Nurse Sign In', 'नर्स लॉगिन')}
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#232B26]">
                  {tr('Need Homecare?', 'होमकेयर चाहिए?')}
                </h3>
                <p className="mt-3.5 text-sm leading-relaxed text-[#4C5A52]">
                  {tr(
                    'This portal is for Nurses only. To book homecare for your family, please visit our main website.',
                    'यह पोर्टल केवल नर्सों के लिए है। परिवार के लिए होमकेयर बुक करने हेतु मुख्य वेबसाइट पर जाएं।'
                  )}
                </p>
                <a
                  href="https://marutidreamkits.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[#214C38] underline-offset-4 hover:underline"
                >
                  {tr('Go to marutidreamkits.com', 'marutidreamkits.com जाएं')}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <h3 className="text-sm font-bold text-[#232B26]">
                  {tr('Support & Trust', 'सहायता और नियम')}
                </h3>
                <ul className="mt-3.5 space-y-2.5 text-sm text-[#4C5A52]">
                  <li>
                    <Link href="/contact" className="hover:text-[#214C38]">
                      {tr('Contact & Grievance Officer', 'संपर्क / शिकायत अधिकारी')}
                    </Link>
                  </li>
                  <li>
                    <Link href="/privacy" className="hover:text-[#214C38]">
                      {tr('Privacy Policy (DPDP)', 'गोपनीयता नीति')}
                    </Link>
                  </li>
                  <li>
                    <Link href="/terms" className="hover:text-[#214C38]">
                      {tr('Terms & 112 Notice', 'नियम और शर्तें')}
                    </Link>
                  </li>
                  <li>
                    <Link href="/refund-policy" className="hover:text-[#214C38]">
                      {tr('Refund & Cancellation Policy', 'रिफंड और रद्दीकरण नीति')}
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-3 border-t border-[#DED7CA] pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-[#5A665F]">
              © {new Date().getFullYear()} Maruti Dreamkits · Dedicated Nurse Portal
            </p>
            <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#4C5A52]">
              <Link href="/contact" className="hover:text-[#214C38]">
                Contact
              </Link>
              <Link href="/privacy" className="hover:text-[#214C38]">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-[#214C38]">
                Terms
              </Link>
              <Link href="/refund-policy" className="hover:text-[#214C38]">
                Refund Policy
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Fixed Mobile 5-Icon Thumb-First Bottom Navigation Bar (Consistent with Logged-In Web App) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E4DED3] bg-[#FBF9F5]/95 pb-safe backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-1">
          <Link
            href="/"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isActive('/') ? 'text-[#214C38]' : 'text-[#627068]'
            }`}
          >
            <Home className="h-5 w-5" />
            <span>{tr('Home', 'होम')}</span>
          </Link>

          <Link
            href="/how-it-works"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isActive('/how-it-works') ? 'text-[#214C38]' : 'text-[#627068]'
            }`}
          >
            <Compass className="h-5 w-5" />
            <span>{tr('Steps', 'प्रक्रिया')}</span>
          </Link>

          {/* Raised Center Primary Action Button (Thumb Anchor) */}
          <Link
            href={portalHref}
            className="flex flex-col items-center justify-center"
            aria-label={user ? tr('Open Portal', 'पोर्टल खोलें') : tr('Join Free', 'जुड़ें')}
          >
            <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full border-4 border-[#FBF9F5] bg-[#214C38] text-white shadow-md transition-transform active:scale-95">
              {user ? <ShieldCheck className="h-5.5 w-5.5" /> : <UserPlus className="h-5.5 w-5.5" />}
            </span>
            <span className="mt-0.5 text-[10px] font-bold text-[#214C38]">
              {user ? tr('Portal', 'पोर्टल') : tr('Join', 'जुड़ें')}
            </span>
          </Link>

          <Link
            href="/homecare-services"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isActive('/homecare-services') ? 'text-[#214C38]' : 'text-[#627068]'
            }`}
          >
            <HeartPulse className="h-5 w-5" />
            <span>{tr('Care', 'सेवाएं')}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              mobileMenuOpen ? 'text-[#214C38]' : 'text-[#627068]'
            }`}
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
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);

  const isAdmin = user?.role === 'admin';
  const isClinicalReviewer = user?.role === 'clinical_reviewer';
  const isStaff = isAdmin || isClinicalReviewer;

  const nurseNav = [
    { href: '/nurse/dashboard', label: tr('Home', 'होम'), icon: LayoutDashboard },
    ...(ENABLE_EXTRAS ? [{ href: '/nurse/availability', label: tr('My Availability', 'मेरी उपलब्धता'), icon: CalendarClock }] : []),
    { href: '/nurse/duties', label: tr('Opportunities & Offers', 'केयर अवसर और ऑफर'), icon: BriefcaseMedical },
    { href: '/nurse/assignments', label: tr('My Duties & Care', 'मेरी ड्यूटी और केयर'), icon: Stethoscope },
    ...(ENABLE_EXTRAS
      ? [
          { href: '/nurse/rewards', label: tr('DreamCare Rewards', 'ड्रीमकेयर रिवॉर्ड्स'), icon: Gift },
          { href: '/nurse/referrals', label: tr('Referrals', 'रेफरल'), icon: Share2 },
          { href: '/nurse/learning', label: tr('Learning Centre', 'लर्निंग सेंटर'), icon: BookOpen },
        ]
      : []),
    { href: '/nurse/profile', label: tr('My Profile', 'मेरी प्रोफ़ाइल'), icon: UserRound },
    { href: '/nurse/documents', label: tr('Documents & Verification', 'दस्तावेज़ और सत्यापन'), icon: FileText },
    { href: '/nurse/police-verification', label: tr('Police Check', 'पुलिस सत्यापन'), icon: ShieldCheck },
    { href: '/nurse/screening', label: tr('Safety Check', 'सुरक्षा जांच'), icon: ClipboardCheck },
    { href: '/nurse/review-submit', label: tr('Review & Submit', 'समीक्षा और सबमिट'), icon: Send },
    { href: '/nurse/verified-badge', label: tr('Verified Badge', 'वेरिफाइड बैज'), icon: Award },
    { href: '/nurse/notifications', label: tr('Notifications', 'सूचनाएं'), icon: Bell },
    ...(ENABLE_EXTRAS ? [{ href: '/nurse/community', label: tr('Nurse Community', 'नर्स कम्युनिटी'), icon: MessageSquare }] : []),
    { href: '/nurse/help', label: tr('Help & Support', 'सहायता'), icon: HelpCircle },
    { href: '/nurse/privacy-settings', label: tr('Privacy & Settings', 'गोपनीयता और सेटिंग्स'), icon: Lock },
  ];

  const adminNav = [
    { href: '/admin/dashboard', label: tr('Overview', 'ओवरव्यू'), icon: LayoutDashboard },
    ...(ENABLE_EXTRAS ? [{ href: '/admin/network', label: tr('Nurse Network CRM', 'नर्स नेटवर्क CRM'), icon: Network }] : []),
    { href: '/admin/applications', label: tr('Nurse Applications', 'नर्स आवेदन'), icon: Users },
    { href: '/admin/duties', label: tr('Match & Duties', 'मैचिंग और ड्यूटी'), icon: BriefcaseMedical },
    ...(isAdmin ? [{ href: '/admin/enquiries', label: tr('Enquiries & Governance', 'पूछताछ और गोपनीयता'), icon: Inbox }] : []),
    ...(ENABLE_EXTRAS ? [{ href: '/admin/community', label: tr('Community', 'कम्युनिटी'), icon: MessageSquare }] : []),
  ];

  const nav = isStaff ? adminNav : nurseNav;
  const activeItem = nav.find((item) => location === item.href || location.startsWith(`${item.href}/`));
  const isRouteActive = (href: string) => location === href || location.startsWith(`${href}/`);
  const isApplicationsTab =
    location === '/nurse/duties' &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('tab') === 'applications';

  const handleLogout = async () => {
    setProfileSheetOpen(false);
    setDrawerOpen(false);
    await logout();
    setLocation('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-[#DCE6DE] px-5">
        <BrandMark />
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close menu"
          className="rounded-lg p-1.5 text-[#4C5D53] hover:bg-[#E4F1E7] lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-[#E4F1E7] bg-[#F8F7F1]/70 px-5 py-3.5">
        <p className="truncate text-sm font-bold text-[#29332D]">{user?.full_name}</p>
        <p className="truncate text-xs text-[#4C5D53]">{user?.email}</p>
        <p className="mt-1 text-[11px] font-bold text-[#214C38]">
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
                  ? 'bg-[#E4F1E7] text-[#214C38]'
                  : 'text-[#4C5D53] hover:bg-[#F8F7F1] hover:text-[#29332D]'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#214C38]' : 'text-[#8EAA91]'}`} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-[#DCE6DE] p-3">
        <div className="flex items-center justify-between gap-2 px-2">
          <Link
            href="/legal"
            className="text-xs font-semibold text-[#4C5D53] hover:text-[#214C38]"
          >
            Legal Centre
          </Link>
          <a
            href="https://marutidreamkits.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#4C5D53] hover:text-[#214C38]"
          >
            <span>Main Site</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          {tr('Sign Out', 'साइन आउट')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F7F1]">
      <OfflineIndicator />
      <GmpQuotaBanner />
      <div className="flex flex-1">
        <aside className="hidden w-[256px] shrink-0 border-r border-[#DCE6DE] lg:block">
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
              <Link href="/" className="inline-flex shrink-0 items-center lg:hidden">
                <img
                  src={PORTAL_LOGO_SRC}
                  alt="Maruti Dreamkits — MD Nurse"
                  className="h-7 w-auto object-contain"
                />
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DCE6DE] bg-white text-[#214C38] hover:bg-[#E4F1E7]/50 sm:w-auto sm:gap-1.5 sm:rounded-xl sm:px-3 sm:text-xs sm:font-semibold sm:text-[#29332D]"
              >
                {isStaff ? <Users className="h-4 w-4 text-[#214C38]" /> : <Bell className="h-4 w-4 text-[#214C38]" />}
                <span className="hidden sm:inline">{isStaff ? tr('Queue', 'सूची') : tr('Alerts', 'अलर्ट')}</span>
              </Link>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-6 lg:pb-8">
            {children}
          </main>
        </div>
      </div>

      {/* Logged-In Mobile Thumb-First 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Workspace mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DCE6DE] bg-white/95 pb-safe backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-1">
          {isStaff ? (
            <>
              <Link
                href="/admin/dashboard"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isRouteActive('/admin/dashboard') ? 'text-[#214C38]' : 'text-[#4C5D53]'
                }`}
              >
                <LayoutDashboard className="h-5 w-5" />
                <span>{tr('Home', 'होम')}</span>
              </Link>
              <Link
                href="/admin/applications"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isRouteActive('/admin/applications') ? 'text-[#214C38]' : 'text-[#4C5D53]'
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
                <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full border-4 border-white bg-[#214C38] text-white shadow-md active:scale-95">
                  <BriefcaseMedical className="h-5 w-5" />
                </span>
                <span className="mt-0.5 text-[10px] font-bold text-[#214C38]">
                  {tr('Duties', 'ड्यूटी')}
                </span>
              </Link>
              <Link
                href={isAdmin ? '/admin/enquiries' : ENABLE_EXTRAS ? '/admin/community' : '/admin/applications'}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isRouteActive(isAdmin ? '/admin/enquiries' : ENABLE_EXTRAS ? '/admin/community' : '/admin/applications')
                    ? 'text-[#214C38]'
                    : 'text-[#4C5D53]'
                }`}
              >
                {isAdmin ? <Inbox className="h-5 w-5" /> : ENABLE_EXTRAS ? <MessageSquare className="h-5 w-5" /> : <Users className="h-5 w-5" />}
                <span>{isAdmin ? tr('Desk', 'डेस्क') : ENABLE_EXTRAS ? tr('Feed', 'कम्युनिटी') : tr('Queue', 'सूची')}</span>
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#4C5D53]"
              >
                <Menu className="h-5 w-5" />
                <span>{tr('More', 'मेनू')}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/nurse/dashboard"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                  isRouteActive('/nurse/dashboard') ? 'text-[#214C38]' : 'text-[#4C5D53]'
                }`}
              >
                <Home className="h-5 w-5" />
                <span>{tr('Home', 'होम')}</span>
              </Link>
              <Link
                href="/nurse/duties"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                  isRouteActive('/nurse/duties') && !isApplicationsTab ? 'text-[#214C38]' : 'text-[#4C5D53]'
                }`}
              >
                <BriefcaseMedical className="h-5 w-5" />
                <span>{tr('Opportunities', 'अवसर')}</span>
              </Link>
              <Link
                href="/nurse/duties?tab=applications"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                  isApplicationsTab ? 'text-[#214C38]' : 'text-[#4C5D53]'
                }`}
              >
                <ClipboardList className="h-5 w-5" />
                <span>{tr('Applications', 'आवेदन')}</span>
              </Link>
              <Link
                href="/nurse/assignments"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                  isRouteActive('/nurse/assignments') ? 'text-[#214C38]' : 'text-[#4C5D53]'
                }`}
              >
                <Stethoscope className="h-5 w-5" />
                <span>{tr('My Duties', 'मेरी ड्यूटी')}</span>
              </Link>
              <button
                type="button"
                onClick={() => setProfileSheetOpen(true)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                  profileSheetOpen ||
                  isRouteActive('/nurse/profile') ||
                  isRouteActive('/nurse/documents') ||
                  isRouteActive('/nurse/privacy-settings')
                    ? 'text-[#214C38]'
                    : 'text-[#4C5D53]'
                }`}
              >
                <UserRound className="h-5 w-5" />
                <span>{tr('Profile', 'प्रोफ़ाइल')}</span>
              </button>
            </>
          )}
        </div>
      </nav>

      {/* Compact Mobile Profile & More Bottom Sheet for Nurses */}
      {!isStaff && profileSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#29332D]/50 backdrop-blur-[2px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Profile and More Menu"
          onClick={() => setProfileSheetOpen(false)}
        >
          <div
            className="w-full max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-[#DCE6DE] bg-[#F8F7F1] p-5 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#8EAA91]/50" />
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#DCE6DE]">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#29332D]">{user?.full_name}</p>
                <p className="truncate text-xs text-[#4C5D53]">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setProfileSheetOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#4C5D53]"
                aria-label="Close profile menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {[
                ...(ENABLE_EXTRAS
                  ? [
                      { href: '/nurse/availability', label: 'My Availability', icon: CalendarClock },
                      { href: '/nurse/rewards', label: 'DreamCare Rewards', icon: Gift },
                      { href: '/nurse/referrals', label: 'Referrals', icon: Share2 },
                      { href: '/nurse/learning', label: 'Learning Centre', icon: BookOpen },
                    ]
                  : []),
                { href: '/nurse/profile', label: 'My Profile', icon: UserRound },
                { href: '/nurse/documents', label: 'Docs & Verification', icon: FileText },
                { href: '/nurse/police-verification', label: 'Police Check', icon: ShieldCheck },
                { href: '/nurse/screening', label: 'Safety Check', icon: ClipboardCheck },
                { href: '/nurse/verified-badge', label: 'Verified Badge', icon: Award },
                { href: '/nurse/review-submit', label: 'Review & Submit', icon: Send },
                { href: '/nurse/notifications', label: 'Notifications', icon: Bell },
                ...(ENABLE_EXTRAS ? [{ href: '/nurse/community', label: 'Nurse Community', icon: MessageSquare }] : []),
                { href: '/nurse/help', label: 'Help & Support', icon: HelpCircle },
                { href: '/nurse/privacy-settings', label: 'Privacy & Settings', icon: Lock },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setProfileSheetOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl border border-[#DCE6DE] bg-white px-3 py-3 text-xs font-bold text-[#29332D] active:scale-[0.98]"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E4F1E7] text-[#214C38]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
