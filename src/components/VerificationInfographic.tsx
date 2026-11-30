import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Pause,
  Play,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useLanguage } from '@/context/language-context';

export function VerificationInfographic() {
  const { tr } = useLanguage();
  const [activeIdx, setActiveIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);

  const stages = [
    {
      num: '01',
      icon: UserPlus,
      title: tr('Register & OTP', 'पंजीकरण और OTP'),
      short: tr('Sign up with mobile & verify 6-digit OTP.', 'मोबाइल से साइन अप करें और 6-अंकों का OTP सत्यापित करें।'),
      detail: tr(
        'Enter your name, email, and mobile number. Instant 6-digit OTP unlocks your private nurse dashboard.',
        'अपना नाम, ईमेल और मोबाइल नंबर दर्ज करें। तुरंत 6-अंकों के OTP से आपका नर्स डैशबोर्ड खुल जाएगा।'
      ),
    },
    {
      num: '02',
      icon: ClipboardCheck,
      title: tr('Profile & Nursing Credentials', 'प्रोफ़ाइल और नर्सिंग क्रेडेंशियल'),
      short: tr('Add skills, experience & shift availability.', 'कौशल, अनुभव और शिफ्ट उपलब्धता जोड़ें।'),
      detail: tr(
        'Fill in your clinical experience, nursing credentials, preferred locality, and shift preferences at your own pace.',
        'अपना क्लिनिकल अनुभव, नर्सिंग क्रेडेंशियल, पसंदीदा क्षेत्र और शिफ्ट प्राथमिकताएं आसानी से भरें।'
      ),
    },
    {
      num: '03',
      icon: FileCheck2,
      title: tr('Document Upload', 'दस्तावेज़ अपलोड'),
      short: tr('ID & address mandatory; certificates good to have.', 'पहचान और पता अनिवार्य; प्रमाण-पत्र होना बेहतर है।'),
      detail: tr(
        'Upload Government ID and Address Proof securely. Nursing Qualification, Registration, and Police Clearance are optional (good to have).',
        'सरकारी पहचान पत्र और पते का प्रमाण सुरक्षित रूप से अपलोड करें। नर्सिंग योग्यता, पंजीकरण और पुलिस प्रमाण-पत्र वैकल्पिक (होना बेहतर) हैं।'
      ),
    },
    {
      num: '04',
      icon: ShieldCheck,
      title: tr('Safety Check & Consent', 'सुरक्षा जांच और सहमति'),
      short: tr('10-question care check & police consent.', '10-प्रश्नों की देखभाल जांच और पुलिस सहमति।'),
      detail: tr(
        'Complete a short practical home-care safety questionnaire and confirm residential consent for background verification.',
        'होम-केयर सुरक्षा प्रश्नावली पूरी करें और बैकग्राउंड सत्यापन के लिए पते की सहमति दें।'
      ),
    },
    {
      num: '05',
      icon: UserCheck,
      title: tr('Human Admin Approval', 'एडमिन सत्यापन और स्वीकृति'),
      short: tr('Team reviews & activates your nurse profile.', 'टीम समीक्षा करके आपकी प्रोफ़ाइल सक्रिय करती है।'),
      detail: tr(
        'Our human verification desk reviews your application, approves your profile, and unlocks the full Nurse Portal.',
        'हमारी सत्यापन टीम आपके आवेदन की जांच करती है, प्रोफ़ाइल स्वीकृत करती है और पूरा नर्स पोर्टल अनलॉक करती है।'
      ),
    },
  ];

  useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % stages.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [autoPlay, stages.length]);

  const progressPct = ((activeIdx + 1) / stages.length) * 100;
  const activeStage = stages[activeIdx];
  const ActiveIcon = activeStage.icon;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#1BA39C]">
            {tr('Interactive Process Flow', 'इंटरैक्टिव प्रक्रिया')}
          </p>
          <h2 className="mt-0.5 font-display text-lg font-bold text-[#172B4D] sm:text-xl">
            {tr('5-Step Verification Journey', '5-चरणीय सत्यापन यात्रा')}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setAutoPlay((v) => !v)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#172B4D] hover:bg-slate-100"
        >
          {autoPlay ? <Pause className="h-3.5 w-3.5 text-[#145DA0]" /> : <Play className="h-3.5 w-3.5 text-[#145DA0]" />}
          {autoPlay ? tr('Pause', 'रोकें') : tr('Auto Play', 'स्वतः चलाएं')}
        </button>
      </div>

      {/* Animated Progress Track */}
      <div className="relative mt-7">
        <div className="hidden h-1.5 w-full overflow-hidden rounded-full bg-slate-100 md:block">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[#145DA0] to-[#1BA39C]"
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-5">
          {stages.map((stage, idx) => {
            const Icon = stage.icon;
            const isActive = idx === activeIdx;
            const isCompleted = idx < activeIdx;

            return (
              <motion.button
                key={stage.num}
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  setActiveIdx(idx);
                }}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.18 }}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                  isActive
                    ? 'border-[#145DA0] bg-[#F0F7FC]'
                    : isCompleted
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <motion.div
                    animate={{ scale: isActive ? 1.08 : 1 }}
                    transition={{ duration: 0.25 }}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      isActive
                        ? 'bg-[#145DA0] text-white'
                        : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </motion.div>
                  <span className="font-mono text-xs font-bold text-slate-400">{stage.num}</span>
                </div>

                <p className={`mt-3 text-xs font-bold ${isActive ? 'text-[#145DA0]' : 'text-[#172B4D]'}`}>
                  {stage.title}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-[#4A5D75]">{stage.short}</p>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Active Stage Spotlight */}
      <motion.div
        key={activeStage.num}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="mt-5 flex flex-col gap-3 rounded-xl border border-[#C5DFEE] bg-[#F8FBFD] p-4 sm:flex-row sm:items-center"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#145DA0] text-white">
          <ActiveIcon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#1BA39C]">
            {tr(`Stage ${activeStage.num}`, `चरण ${activeStage.num}`)} — {activeStage.title}
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-[#172B4D]">{activeStage.detail}</p>
        </div>
      </motion.div>
    </div>
  );
}
