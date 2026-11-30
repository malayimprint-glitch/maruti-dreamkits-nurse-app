import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import {
  Award,
  Bell,
  BriefcaseMedical,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Send,
  ShieldCheck,
  Stethoscope,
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
      className="sticky top-0 z-50 flex items-center justify-between gap-4 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900"
    >
      <span>
        Google Maps demo quota exceeded. To continue using Maps, add your own Google Maps Platform API key.{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline hover:text-amber-950"
        >
          How to fix this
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

export function LanguageToggle() {
  const { lang, setLang } = useLanguage();
  return (
    <div
      className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold"
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`rounded-md px-2.5 py-1 transition-colors ${
          lang === 'en' ? 'bg-white text-[#145DA0] shadow-xs' : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('hi')}
        className={`rounded-md px-2.5 py-1 transition-colors ${
          lang === 'hi' ? 'bg-white text-[#145DA0] shadow-xs' : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        हिंदी
      </button>
    </div>
  );
}

export function BrandMark() {
  const { tr } = useLanguage();
  return (
    <Link href="/" className="flex items-center gap-2.5 focus:outline-none">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#145DA0] text-white">
        <Stethoscope className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <span className="block font-display text-base font-bold tracking-tight text-[#172B4D]">
          Maruti Dreamkits
        </span>
        <span className="block text-[11px] font-semibold text-[#1BA39C]">
          {tr('Nurse Portal', 'नर्स पोर्टल')}
        </span>
      </div>
    </Link>
  );
}

export function PublicShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const { tr } = useLanguage();

  const navItems = [
    { href: '/how-it-works', label: tr('How It Works', 'यह कैसे काम करता है') },
    { href: '/documents-required', label: tr('Documents', 'दस्तावेज़') },
    { href: '/login', label: tr('Sign In', 'साइन इन') },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8FA]">
      <GmpQuotaBanner />
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandMark />

          <nav className="hidden items-center gap-7 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap text-sm font-semibold transition-colors ${
                  location === item.href
                    ? 'text-[#145DA0]'
                    : 'text-[#4A5D75] hover:text-[#172B4D]'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <a
              href="https://marutidreamkits.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-[#4A5D75] hover:text-[#145DA0]"
            >
              {tr('Book a Nurse', 'नर्स बुक करें')}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <LanguageToggle />
            {user ? (
              <Link
                href={user.role === 'admin' ? '/admin/dashboard' : '/nurse/dashboard'}
                className="inline-flex h-10 items-center rounded-lg bg-[#145DA0] px-4 text-sm font-semibold text-white hover:bg-[#0F487D]"
              >
                {user.role === 'admin'
                  ? tr('Admin Desk', 'एडमिन डेस्क')
                  : tr('My Dashboard', 'मेरा डैशबोर्ड')}
              </Link>
            ) : (
              <Link
                href="/register"
                className="inline-flex h-10 items-center rounded-lg bg-[#145DA0] px-4 text-sm font-semibold text-white hover:bg-[#0F487D]"
              >
                {tr('Join as a Nurse', 'नर्स के रूप में जुड़ें')}
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <LanguageToggle />
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-[#172B4D] hover:bg-slate-50"
                >
                  {item.label}
                </Link>
              ))}
              <a
                href="https://marutidreamkits.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#4A5D75] hover:bg-slate-50"
              >
                {tr('Book a Nurse (marutidreamkits.com)', 'नर्स बुक करें (marutidreamkits.com)')}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <Link
                href={user ? (user.role === 'admin' ? '/admin/dashboard' : '/nurse/dashboard') : '/register'}
                onClick={() => setMobileOpen(false)}
                className="mt-2 inline-flex h-10 items-center justify-center rounded-lg bg-[#145DA0] px-4 text-sm font-semibold text-white"
              >
                {user ? tr('Open Portal', 'पोर्टल खोलें') : tr('Join as a Nurse', 'नर्स के रूप में जुड़ें')}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="text-xs font-medium text-[#4A5D75]">
            © {new Date().getFullYear()} Maruti Dreamkits — {tr('Home-Care Nurse Matchmaking & Onboarding', 'होम-केयर नर्स मैचमेकिंग और ऑनबोर्डिंग')}
          </p>
          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#4A5D75]">
            <Link href="/how-it-works" className="hover:text-[#145DA0]">{tr('How It Works', 'कैसे काम करता है')}</Link>
            <Link href="/documents-required" className="hover:text-[#145DA0]">{tr('Documents', 'दस्तावेज़')}</Link>
            <Link href="/login" className="hover:text-[#145DA0]">{tr('Sign In', 'साइन इन')}</Link>
            <a
              href="https://marutidreamkits.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#145DA0]"
            >
              marutidreamkits.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { tr } = useLanguage();
  const [location, setLocation] = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isAdmin = user?.role === 'admin';

  const nurseNav = [
    { href: '/nurse/dashboard', label: tr('Dashboard', 'डैशबोर्ड'), icon: LayoutDashboard },
    { href: '/nurse/profile', label: tr('My Profile', 'मेरी प्रोफ़ाइल'), icon: UserRound },
    { href: '/nurse/documents', label: tr('Documents', 'दस्तावेज़'), icon: FileText },
    { href: '/nurse/police-verification', label: tr('Police Check', 'पुलिस सत्यापन'), icon: ShieldCheck },
    { href: '/nurse/screening', label: tr('Safety Check', 'सुरक्षा जांच'), icon: ClipboardCheck },
    { href: '/nurse/review-submit', label: tr('Review & Submit', 'समीक्षा और सबमिट'), icon: Send },
    { href: '/nurse/verified-badge', label: tr('Get Verified Badge', 'वेरिफाइड बैज पाएं'), icon: Award },
    { href: '/nurse/duties', label: tr('My Bookings & Duties', 'मेरी बुकिंग और ड्यूटी'), icon: BriefcaseMedical },
    { href: '/nurse/community', label: tr('Nurse Community', 'नर्स कम्युनिटी'), icon: MessageSquare },
    { href: '/nurse/notifications', label: tr('Alerts', 'सूचनाएं'), icon: Bell },
    { href: '/nurse/help', label: tr('Help', 'सहायता'), icon: HelpCircle },
  ];

  const adminNav = [
    { href: '/admin/dashboard', label: tr('Overview', 'ओवरव्यू'), icon: LayoutDashboard },
    { href: '/admin/applications', label: tr('Nurse Applications', 'नर्स आवेदन'), icon: Users },
    { href: '/admin/duties', label: tr('Match & Duties', 'मैचिंग और ड्यूटी'), icon: BriefcaseMedical },
    { href: '/admin/community', label: tr('Community', 'कम्युनिटी'), icon: MessageSquare },
  ];

  const nav = isAdmin ? adminNav : nurseNav;
  const activeItem = nav.find((item) => location === item.href || location.startsWith(`${item.href}/`));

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
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-slate-100 px-5 py-3.5">
        <p className="truncate text-sm font-bold text-[#172B4D]">{user?.full_name}</p>
        <p className="truncate text-xs text-slate-500">{user?.email}</p>
        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-[#1BA39C]">
          {isAdmin ? tr('Admin Desk', 'एडमिन डेस्क') : tr('Nurse Account', 'नर्स खाता')}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = location === item.href || location.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setDrawerOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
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
          className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-[#4A5D75] hover:bg-slate-100"
        >
          <span>marutidreamkits.com</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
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
        <aside className="hidden w-[260px] shrink-0 border-r border-slate-200 lg:block">
          <div className="sticky top-0 h-screen">{sidebarContent}</div>
        </aside>

        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="w-[270px] max-w-[82vw] border-r border-slate-200 bg-white shadow-xl">
              {sidebarContent}
            </div>
            <div className="flex-1 bg-slate-900/40" onClick={() => setDrawerOpen(false)} />
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm">
                <span className="hidden font-semibold text-slate-400 sm:inline">
                  {isAdmin ? tr('Admin', 'एडमिन') : tr('Nurse', 'नर्स')}
                </span>
                <span className="hidden text-slate-300 sm:inline">/</span>
                <span className="font-bold text-[#172B4D]">
                  {activeItem?.label || (location.includes('/admin/applications/') ? tr('Application Review', 'आवेदन समीक्षा') : tr('Workspace', 'पोर्टल'))}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Globe className="hidden h-4 w-4 text-slate-400 sm:block" />
              <LanguageToggle />
              {!isAdmin && (
                <Link
                  href="/nurse/documents"
                  className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#172B4D] hover:bg-slate-50 sm:inline-flex"
                >
                  <FileCheck2 className="h-3.5 w-3.5 text-[#1BA39C]" />
                  {tr('Docs', 'दस्तावेज़')}
                </Link>
              )}
              <Link
                href={isAdmin ? '/admin/applications' : '/nurse/notifications'}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#172B4D] hover:bg-slate-50"
              >
                {isAdmin ? <Users className="h-4 w-4 text-[#145DA0]" /> : <Bell className="h-4 w-4 text-[#145DA0]" />}
                <span className="hidden sm:inline">{isAdmin ? tr('Queue', 'सूची') : tr('Alerts', 'अलर्ट')}</span>
              </Link>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
