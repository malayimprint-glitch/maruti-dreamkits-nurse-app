import { type FormEvent, useEffect, useState } from 'react';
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
  Loader2,
  Lock,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Wind,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PortalShell';
import { InlineNotice, SurfaceCard } from '@/components/ui-kit';
import { useLanguage } from '@/context/language-context';
import { apiRequest } from '@/lib/api';

const CARE_CATEGORIES = [
  {
    name: 'Home Nursing',
    desc: 'Trained nurses for structured medication support, vitals checks, injections, and clinical home care.',
    icon: Stethoscope,
    tint: 'bg-[#EDF4FF] text-[#145DA0]',
  },
  {
    name: 'Elderly Care',
    desc: 'Compassionate daily assistance, mobility support, companionship, and vitals tracking for senior family members.',
    icon: HeartPulse,
    tint: 'bg-[#FFF7DC] text-[#92400E]',
  },
  {
    name: 'Bedridden Patient Care',
    desc: 'Dedicated repositioning, hygiene, sponge bath, feeding assistance, and pressure-sore prevention routines.',
    icon: BedDouble,
    tint: 'bg-[#EAF7EE] text-[#166534]',
  },
  {
    name: 'Post-hospitalisation Care',
    desc: 'Smooth recovery transition after discharge with surgical dressing support, vitals monitoring, and doctor follow-ups.',
    icon: Activity,
    tint: 'bg-[#FCEEF4] text-[#9D174D]',
  },
  {
    name: 'Stroke Recovery Support',
    desc: 'Structured home rehabilitation support including physiotherapy assistance, swallow precautions, and mobility care.',
    icon: HeartHandshake,
    tint: 'bg-[#F2EEFF] text-[#5B21B6]',
  },
  {
    name: 'Specialised Nursing Care',
    desc: 'High-acuity clinical support matched only with clinically reviewed and qualified nursing professionals.',
    icon: ShieldCheck,
    tint: 'bg-[#E6F6FA] text-[#075985]',
  },
  {
    name: 'Tracheostomy Care',
    desc: 'Airway hygiene, suctioning assistance, and SpO2 monitoring subject to strict clinical competency verification.',
    icon: Wind,
    tint: 'bg-[#E6F7F5] text-[#0F766E]',
  },
  {
    name: 'Tube Feeding Support',
    desc: 'Safe PEG and Ryles tube feeding routines, hygiene checks, and aspiration prevention by eligible nurses.',
    icon: Syringe,
    tint: 'bg-[#EDF4FF] text-[#145DA0]',
  },
  {
    name: 'Palliative Care',
    desc: 'Dignified comfort-focused home care supporting symptom monitoring and family peace of mind.',
    icon: Home,
    tint: 'bg-[#EEF7EA] text-[#2F6B2F]',
  },
  {
    name: 'Long-term & Short-term Homecare Support',
    desc: 'Flexible care durations from 2–3 days and weekly recovery shifts up to multi-month or 1-year home care.',
    icon: CalendarClock,
    tint: 'bg-[#FFF9E6] text-[#92400E]',
  },
] as const;

const DUTY_TYPES = [
  'Visiting Nurse',
  'Day Duty (8–12 Hours)',
  'Night Duty (12 Hours)',
  '24-Hour Duty',
  'Live-in Care',
  'Short-term Recovery Care (2–14 Days)',
  'Long-term Home Care (1+ Month)',
  'Not Sure — Need Guidance',
] as const;

export function HomecareServicesPage() {
  const { tr } = useLanguage();

  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [cityLocality, setCityLocality] = useState('');
  const [careCategory, setCareCategory] = useState<string>(CARE_CATEGORIES[0].name);
  const [patientRequirement, setPatientRequirement] = useState('');
  const [expectedStartDate, setExpectedStartDate] = useState('');
  const [preferredDutyType, setPreferredDutyType] = useState<string>(DUTY_TYPES[1]);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Hidden honeypot

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<{ enquiryRef: string; message: string } | null>(null);

  useEffect(() => {
    const hash = window.location.hash.replace('#', '');
    if (hash) {
      window.setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, []);

  const selectCategoryAndScroll = (categoryName: string) => {
    setCareCategory(categoryName);
    document.getElementById('care-enquiry')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/api/enquiries/family-care', {
        method: 'POST',
        body: {
          full_name: fullName,
          mobile,
          email,
          city_locality: cityLocality,
          patient_care_requirement: patientRequirement,
          required_care_category: careCategory,
          expected_start_date: expectedStartDate,
          preferred_duty_type: preferredDutyType,
          message,
          website,
        },
      });
      setConfirmation({
        enquiryRef: res.enquiryRef,
        message: res.message,
      });
      setFullName('');
      setMobile('');
      setEmail('');
      setCityLocality('');
      setPatientRequirement('');
      setExpectedStartDate('');
      setMessage('');
    } catch (err: any) {
      setError(err?.message || 'Unable to submit your care enquiry. Please check the form fields and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicShell>
      {/* 1. HERO SECTION */}
      <section className="border-b border-[#E8E2D7] bg-[#FBF9F5]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-sm font-semibold text-[#C96B4B]">
                {tr('Homecare Services · For Families & Patients', 'होमकेयर सेवाएं · परिवारों और मरीजों के लिए')}
              </p>
              <h1 className="mt-3 font-editorial text-3xl font-semibold leading-[1.12] text-[#232B26] sm:text-4xl lg:text-[48px] [text-wrap:balance]">
                {tr('Trusted home nursing, right where your family feels safest.', 'भरोसेमंद होमकेयर, सीधे आपके घर पर।')}
              </h1>
              <p className="mt-4 max-w-2xl text-[16px] leading-[1.65] text-[#4C5A52]">
                {tr(
                  'Share your family’s care needs confidentially with Maruti Dreamkits. Our Admin coordination team reviews your requirements, checks professional eligibility, and arranges a guided introduction before any home care booking begins.',
                  'अपनी होमकेयर ज़रूरतें गोपनीय रूप से साझा करें। हमारी टीम उपयुक्त और सत्यापित नर्स का चयन कर इंटरव्यू के बाद बुकिंग तय करती है।'
                )}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => document.getElementById('care-enquiry')?.scrollIntoView({ behavior: 'smooth' })}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#214C38] px-6 text-sm font-bold text-white transition-colors hover:bg-[#193A2B] cursor-pointer"
                >
                  {tr('Submit Care Enquiry', 'देखभाल अनुरोध भेजें')}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="https://marutidreamkits.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-[#D8D0C3] bg-white px-5 text-sm font-semibold text-[#232B26] transition-colors hover:bg-[#F4EFE6]"
                >
                  {tr('Visit marutidreamkits.com', 'marutidreamkits.com पर जाएं')}
                  <ExternalLink className="h-4 w-4 text-[#214C38]" />
                </a>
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

      {/* 2. 10 SERVICE CATEGORIES */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#C96B4B]">Care Categories</p>
            <h2 className="mt-1.5 font-editorial text-2xl font-semibold text-[#232B26] sm:text-3xl">
              Homecare support tailored to your family’s needs
            </h2>
            <p className="mt-2 text-[15px] text-[#4C5A52]">
              Tap any care category below to pre-fill your confidential enquiry form.
            </p>
          </div>
          <Link href="/how-it-works" className="text-sm font-bold text-[#214C38] underline-offset-4 hover:underline">
            How we verify nurses →
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CARE_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const selected = careCategory === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => selectCategoryAndScroll(cat.name)}
                className={`flex flex-col justify-between rounded-[22px] border p-4 text-left transition-all hover:-translate-y-0.5 cursor-pointer ${
                  selected
                    ? 'border-[#214C38] bg-[#E4F1E7]/70'
                    : 'border-[#E6E0D6] bg-white hover:border-[#C6BFB3]'
                }`}
              >
                <div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4EFE6] text-[#214C38]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3.5 text-[15px] font-bold text-[#232B26]">{cat.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4C5A52]">{cat.desc}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#214C38]">
                  Enquire
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}
        </div>

        {/* Service Availability & Confidentiality Notice */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          <InlineNotice tone="info" title="Service Availability & Eligibility Notice">
            Service availability depends on your city/locality, specific patient care requirements, and the clinical
            eligibility of available verified professionals. High-acuity nursing requests undergo additional clinical
            suitability checks before confirmation.
          </InlineNotice>
          <InlineNotice tone="success" title="Strict Family & Patient Confidentiality">
            Every enquiry submitted below is stored confidentially for Maruti Dreamkits Admin coordination only. Your
            name, phone number, and patient care details are never posted publicly or shared with nurses without your
            authorisation.
          </InlineNotice>
        </div>
      </section>

      {/* 3. FAMILY & PATIENT ENQUIRY FORM */}
      <section id="care-enquiry" className="mx-auto max-w-4xl px-4 pb-16 sm:px-6 lg:px-8">
        <SurfaceCard className="rounded-[28px] border-[#E6E0D6] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C96B4B]">
                <Lock className="h-4 w-4" />
                Confidential Care Enquiry
              </p>
              <h2 className="mt-2 font-editorial text-2xl font-semibold text-[#232B26]">
                Tell us about your homecare requirement
              </h2>
              <p className="mt-1.5 text-sm text-[#4A5D75]">
                Our Admin care desk will review your needs and contact you to discuss suitable options and interview
                coordination.
              </p>
            </div>
          </div>

          {confirmation ? (
            <div className="mt-6 space-y-4">
              <InlineNotice tone="success" title={`Care Enquiry Submitted — Reference ${confirmation.enquiryRef}`}>
                {confirmation.message}
              </InlineNotice>
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-[#172B4D] hover:bg-slate-50"
              >
                Submit Another Care Enquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {error && <InlineNotice tone="error">{error}</InlineNotice>}

              {/* Hidden Honeypot Field */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="family-website">Website</label>
                <input
                  id="family-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="fc-full-name" className="block text-xs font-semibold text-[#172B4D]">
                    Full Name *
                  </label>
                  <input
                    id="fc-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="fc-mobile" className="block text-xs font-semibold text-[#172B4D]">
                    Mobile Number (10 digits) *
                  </label>
                  <input
                    id="fc-mobile"
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="fc-email" className="block text-xs font-semibold text-[#172B4D]">
                    Email (Optional)
                  </label>
                  <input
                    id="fc-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="fc-city" className="block text-xs font-semibold text-[#172B4D]">
                    City / Locality *
                  </label>
                  <input
                    id="fc-city"
                    type="text"
                    required
                    value={cityLocality}
                    onChange={(e) => setCityLocality(e.target.value)}
                    placeholder="e.g. Kothrud, Pune or Indiranagar, Bengaluru"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="fc-category" className="block text-xs font-semibold text-[#172B4D]">
                    Required Care Category *
                  </label>
                  <select
                    id="fc-category"
                    value={careCategory}
                    onChange={(e) => setCareCategory(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  >
                    {CARE_CATEGORIES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="fc-duty-type" className="block text-xs font-semibold text-[#172B4D]">
                    Preferred Duty Type *
                  </label>
                  <select
                    id="fc-duty-type"
                    value={preferredDutyType}
                    onChange={(e) => setPreferredDutyType(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  >
                    {DUTY_TYPES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="fc-start-date" className="block text-xs font-semibold text-[#172B4D]">
                    Expected Start Date (Optional)
                  </label>
                  <input
                    id="fc-start-date"
                    type="date"
                    value={expectedStartDate}
                    onChange={(e) => setExpectedStartDate(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none sm:max-w-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="fc-requirement" className="block text-xs font-semibold text-[#172B4D]">
                    Patient Care Requirement *
                  </label>
                  <textarea
                    id="fc-requirement"
                    required
                    rows={3}
                    value={patientRequirement}
                    onChange={(e) => setPatientRequirement(e.target.value)}
                    placeholder="Briefly describe the care support needed (e.g., mobility support, post-surgery recovery, tube feeding, preferred language, approximate duration)..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="fc-message" className="block text-xs font-semibold text-[#172B4D]">
                    Additional Message or Questions (Optional)
                  </label>
                  <textarea
                    id="fc-message"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Any preferred callback timing or special considerations..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-[#172B4D] focus:border-[#145DA0] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col items-start justify-between gap-3 border-t border-[#EFEAE0] pt-4 sm:flex-row sm:items-center">
                <p className="text-xs text-[#5A665F]">
                  Confidential — accessible only to authorised Maruti Dreamkits Admin coordinators.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#214C38] px-7 text-sm font-bold text-white transition-colors hover:bg-[#193A2B] disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? 'Submitting...' : 'Submit Care Enquiry'}
                </button>
              </div>
            </form>
          )}
        </SurfaceCard>
      </section>
    </PublicShell>
  );
}
