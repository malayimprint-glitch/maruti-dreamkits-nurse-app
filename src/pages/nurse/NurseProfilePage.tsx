import { useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  Eye,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
  UserRound,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, ModalSheet, SectionHeader, StatusBadge, SurfaceCard } from '@/components/ui-kit';
import { ServiceAreaMap, type SelectedLocation } from '@/components/maps/ServiceAreaMap';
import { VoiceInputWrapper } from '@/components/VoiceInputWrapper';
import { apiRequest, fetchAuthorizedBlobUrl } from '@/lib/api';
import { useAuth } from '@/context/auth-context';

const STEPS = [
  { id: 1, label: 'Personal & Address' },
  { id: 2, label: 'Nursing Credentials' },
  { id: 3, label: 'Skills & Specialties' },
  { id: 4, label: 'Work Preferences' },
  { id: 5, label: 'References & Conduct' },
];

const LANGUAGES_LIST = ['English', 'Hindi', 'Marathi', 'Gujarati', 'Kannada', 'Tamil', 'Telugu', 'Malayalam', 'Bengali', 'Punjabi', 'Urdu'];
const WORKING_DAYS_DEFAULT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SHIFT_OPTIONS = ['Day Shift', 'Night Shift', '12-Hour Duty', '24-Hour Live-in', 'Short Home Visits (2–4h)'];
const SERVICE_CATEGORIES = [
  'Elderly Home Care',
  'Post-Surgical Recovery',
  'Wound Dressing & Injections',
  'Mother & Newborn Care',
  'Palliative & Bedridden Care',
  'ICU / Ventilator Home Care',
];

export function NurseProfilePage() {
  const { meta, user } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [form, setForm] = useState<any>({
    full_name: user?.full_name || '',
    dob: '',
    gender: 'Female',
    preferred_language: 'English',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    current_address: '',
    permanent_address: '',
    locality: '',
    city: '',
    state: 'Maharashtra',
    pincode: '',
    lat: null,
    lng: null,
    languages: ['English', 'Hindi'],
    qualification: 'B.Sc. Nursing',
    institution: '',
    graduation_year: '',
    council_name: '',
    registration_number: '',
    registration_expiry: '',
    experience_years: 2,
    current_employer: '',
    previous_employment: '',
    clinical_summary: '',
    skills: [] as any[],
    preferred_services: [] as string[],
    high_risk_acknowledged: false,
    care_engagement_mode: 'Both',
    availability_type: 'Full-time',
    duty_duration_preference: 'Both',
    shift_preferences: ['Day Shift'],
    preferred_working_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    travel_radius_km: 10,
    service_area_notes: '',
    available_from: '',
    expected_compensation_daily: '',
    expected_compensation_monthly: '',
    health_declaration: false,
    conduct_declaration: false,
    credentials_locked: 0,
    re_review_required: 0,
    re_review_reason: '',
    application_status: 'Draft',
  });

  const [references, setReferences] = useState<any[]>([]);
  const [newRef, setNewRef] = useState({
    ref_name: '',
    designation: '',
    organization: '',
    phone: '',
    relationship: 'Former Supervisor',
  });
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [overviewMeta, setOverviewMeta] = useState<{
    completion?: any;
    badgeStatus?: string;
    policeStatus?: string;
  }>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/nurse/overview');
      const normalizedSkills = (res.nurseSkills?.length ? res.nurseSkills : res.profile.skills || []).map((s: any) => ({
        id: s.skill_id || s.id,
        level: s.self_declared_level || s.level || 'Basic',
        experience_duration: s.experience_duration || '',
        cases_handled: s.cases_handled || '',
        supporting_evidence: s.supporting_evidence || '',
        assessment_status: s.assessment_status || 'Self-Declared',
        reviewer_remarks: s.reviewer_remarks || '',
      }));

      setForm({
        ...res.profile,
        full_name: res.user?.full_name || user?.full_name || '',
        preferred_language: res.profile.preferred_language || 'English',
        previous_employment: res.profile.previous_employment || '',
        care_engagement_mode: res.profile.care_engagement_mode || 'Both',
        duty_duration_preference: res.profile.duty_duration_preference || 'Both',
        preferred_working_days: res.profile.preferred_working_days || [],
        expected_compensation_daily: res.profile.expected_compensation_daily ?? '',
        expected_compensation_monthly: res.profile.expected_compensation_monthly ?? '',
        languages: res.profile.languages || [],
        skills: normalizedSkills,
        preferred_services: res.profile.preferred_services || [],
        shift_preferences: res.profile.shift_preferences || [],
        high_risk_acknowledged: Boolean(res.profile.high_risk_acknowledged),
        health_declaration: Boolean(res.profile.health_declaration),
        conduct_declaration: Boolean(res.profile.conduct_declaration),
      });
      setReferences(res.references || []);
      setOverviewMeta({
        completion: res.completion,
        badgeStatus: res.badge?.badge_status || 'Not Available',
        policeStatus: res.police?.status || 'Not Started',
      });

      if (res.profile.photo_file_name && user) {
        try {
          const blob = await fetchAuthorizedBlobUrl(`/api/nurse/photo/${user.id}`);
          setPhotoPreviewUrl(blob.blobUrl);
        } catch {
          // ignore
        }
      }
    } catch (err: any) {
      setMessage({ tone: 'error', text: err?.message || 'Failed to load profile.' });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const isLocked = ['Submitted', 'Under Review'].includes(form.application_status);

  const handleSave = async (nextStep?: number) => {
    setSaving(true);
    setMessage(null);
    try {
      const payload = {
        ...form,
        expected_compensation_daily:
          form.expected_compensation_daily === '' || form.expected_compensation_daily === null
            ? null
            : Number(form.expected_compensation_daily),
        expected_compensation_monthly:
          form.expected_compensation_monthly === '' || form.expected_compensation_monthly === null
            ? null
            : Number(form.expected_compensation_monthly),
      };
      const res = await apiRequest('/api/nurse/profile', {
        method: 'PUT',
        body: payload,
      });
      if (res.profile) {
        setForm((prev: any) => ({
          ...prev,
          ...res.profile,
          full_name: form.full_name,
          skills: (res.nurseSkills || res.profile.skills || prev.skills).map((s: any) => ({
            id: s.skill_id || s.id,
            level: s.self_declared_level || s.level || 'Basic',
            experience_duration: s.experience_duration || '',
            cases_handled: s.cases_handled || '',
            supporting_evidence: s.supporting_evidence || '',
            assessment_status: s.assessment_status || 'Self-Declared',
            reviewer_remarks: s.reviewer_remarks || '',
          })),
          expected_compensation_daily: res.profile.expected_compensation_daily ?? '',
          expected_compensation_monthly: res.profile.expected_compensation_monthly ?? '',
        }));
      }
      setMessage({
        tone: 'success',
        text: res.message || 'Profile draft saved.',
      });
      if (nextStep) setStep(nextStep);
    } catch (err: any) {
      setMessage({ tone: 'error', text: err?.message || 'Could not save profile.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (file: File) => {
    setUploadingPhoto(true);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      await apiRequest('/api/nurse/photo', { method: 'POST', body: fd, isFormData: true });
      if (user) {
        const blob = await fetchAuthorizedBlobUrl(`/api/nurse/photo/${user.id}`);
        setPhotoPreviewUrl(blob.blobUrl);
      }
      setMessage({ tone: 'success', text: 'Profile photo updated.' });
    } catch (err: any) {
      setMessage({ tone: 'error', text: err?.message || 'Photo upload failed.' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddReference = async () => {
    if (!newRef.ref_name || !newRef.organization || !newRef.phone) {
      setMessage({ tone: 'error', text: 'Enter reference name, hospital/clinic, and phone number.' });
      return;
    }
    try {
      const res = await apiRequest('/api/nurse/references', { method: 'POST', body: newRef });
      setReferences((prev) => [...prev, res.reference]);
      setNewRef({ ref_name: '', designation: '', organization: '', phone: '', relationship: 'Former Supervisor' });
      setMessage({ tone: 'success', text: 'Professional reference added.' });
    } catch (err: any) {
      setMessage({ tone: 'error', text: err?.message || 'Unable to add reference.' });
    }
  };

  const handleDeleteReference = async (id: number) => {
    await apiRequest(`/api/nurse/references/${id}`, { method: 'DELETE' });
    setReferences((prev) => prev.filter((r) => r.id !== id));
  };

  const handleLocationSelected = (loc: SelectedLocation) => {
    setForm((prev: any) => ({
      ...prev,
      locality: loc.locality || prev.locality,
      city: loc.city || prev.city,
      state: loc.state || prev.state,
      pincode: loc.pincode || prev.pincode,
      current_address: loc.formattedAddress || prev.current_address,
      lat: loc.lat,
      lng: loc.lng,
    }));
  };

  const toggleArrayValue = (
    field: 'languages' | 'preferred_services' | 'shift_preferences' | 'preferred_working_days',
    value: string
  ) => {
    setForm((prev: any) => {
      const curr: string[] = prev[field] || [];
      const next = curr.includes(value) ? curr.filter((v) => v !== value) : [...curr, value];
      return { ...prev, [field]: next };
    });
  };

  const setSkillLevel = (skillId: string, level: string | null) => {
    setForm((prev: any) => {
      const curr: any[] = prev.skills || [];
      if (!level) {
        return { ...prev, skills: curr.filter((s) => s.id !== skillId) };
      }
      const exists = curr.some((s) => s.id === skillId);
      const next = exists
        ? curr.map((s) => (s.id === skillId ? { ...s, level } : s))
        : [
            ...curr,
            {
              id: skillId,
              level,
              experience_duration: '',
              cases_handled: '',
              supporting_evidence: '',
              assessment_status: 'Self-Declared',
              reviewer_remarks: '',
            },
          ];
      return { ...prev, skills: next };
    });
  };

  const updateSkillDetail = (
    skillId: string,
    field: 'experience_duration' | 'cases_handled' | 'supporting_evidence',
    value: string
  ) => {
    setForm((prev: any) => ({
      ...prev,
      skills: (prev.skills || []).map((s: any) => (s.id === skillId ? { ...s, [field]: value } : s)),
    }));
  };

  const selectedHighRiskSkills = (form.skills || []).filter((s: any) =>
    meta?.skills.some((cat) => cat.id === s.id && cat.highRisk)
  );

  if (loading) {
    return (
      <WorkspaceShell>
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#145DA0]" />
          Loading profile builder...
        </div>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell>
      <div className="space-y-6">
        <SectionHeader
          title="Nurse Profile Builder"
          subtitle="Complete all 5 sections accurately. Save draft anytime — your progress is stored securely in the database."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#D4E2D7] bg-white px-3.5 text-sm font-semibold text-[#214C38] hover:bg-[#E4F1E7]"
              >
                <Eye className="h-4 w-4" />
                Preview Profile
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#214C38] px-4 text-sm font-semibold text-white hover:bg-[#193B2B] disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Draft
              </button>
            </div>
          }
        />

        {isLocked && (
          <InlineNotice tone="info" title="Core Credentials Locked During Active Review">
            Because your application is <strong>{form.application_status}</strong>, qualification and Nursing Council registration fields are read-only until review completes or Admin requests a correction. You may still update availability, travel radius, and contact details.
          </InlineNotice>
        )}

        {form.application_status === 'Approved' && (
          <InlineNotice tone="warning" title="Re-Review Policy for Approved Profiles">
            You can update your availability and work preferences anytime. Editing critical nursing credentials or clinical skills on an Approved profile will automatically move your profile to <strong>Under Review</strong> for Clinical Re-Verification.
          </InlineNotice>
        )}

        {Boolean(form.re_review_required) && form.re_review_reason && (
          <InlineNotice tone="warning" title="Re-Review Triggered">
            {form.re_review_reason}
          </InlineNotice>
        )}

        {message && <InlineNotice tone={message.tone}>{message.text}</InlineNotice>}

        {/* Step Navigation Bar */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                step === s.id
                  ? 'border-[#214C38] bg-[#E4F1E7] text-[#214C38]'
                  : 'border-[#DCE8DF] bg-white text-[#4A5A52] hover:bg-[#F8F7F1]'
              }`}
            >
              <span className="font-mono font-bold">0{s.id}</span>
              <span className="truncate">{s.label}</span>
            </button>
          ))}
        </div>

        <SurfaceCard className="p-6">
          {/* STEP 1: PERSONAL & ADDRESS */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="flex flex-col items-start gap-5 border-b border-slate-100 pb-6 sm:flex-row sm:items-center">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  {photoPreviewUrl ? (
                    <img src={photoPreviewUrl} alt="Nurse profile" className="h-full w-full object-cover" />
                  ) : (
                    <UserRound className="h-8 w-8 text-slate-400" />
                  )}
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#172B4D]">Professional Profile Photo</h2>
                  <p className="mt-0.5 text-xs text-[#4A5D75]">
                    Upload a clear front-facing photo (JPG/PNG, max 3 MB) used for your verification record.
                  </p>
                  <label className="mt-2.5 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-[#172B4D] hover:bg-slate-50">
                    {uploadingPhoto ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                    {photoPreviewUrl ? 'Replace Photo' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handlePhotoUpload(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Full Legal Name *</label>
                  <VoiceInputWrapper
                    value={form.full_name || ''}
                    onChange={(val) => setForm((prev: any) => ({ ...prev, full_name: val }))}
                  >
                    <input
                      type="text"
                      value={form.full_name || ''}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      placeholder="Full name as on Government Photo ID"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </VoiceInputWrapper>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Registered Mobile Number</label>
                  <input
                    type="text"
                    readOnly
                    value={user?.mobile || ''}
                    className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-600"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Registered Email Address</label>
                  <input
                    type="text"
                    readOnly
                    value={user?.email || ''}
                    className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Date of Birth *</label>
                  <input
                    type="date"
                    value={form.dob || ''}
                    onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Gender *</label>
                  <select
                    value={form.gender || 'Female'}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Preferred Language</label>
                  <select
                    value={form.preferred_language || 'English'}
                    onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {LANGUAGES_LIST.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Emergency Contact Name</label>
                  <VoiceInputWrapper
                    value={form.emergency_contact_name || ''}
                    onChange={(val) => setForm((prev: any) => ({ ...prev, emergency_contact_name: val }))}
                  >
                    <input
                      type="text"
                      value={form.emergency_contact_name || ''}
                      onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })}
                      placeholder="Family member or spouse name"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </VoiceInputWrapper>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Emergency Contact Mobile</label>
                  <input
                    type="tel"
                    value={form.emergency_contact_phone || ''}
                    onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })}
                    placeholder="10-digit Indian mobile"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="space-y-4 border-t border-slate-100 pt-5">
                <h3 className="text-sm font-bold text-[#172B4D]">Current & Permanent Address (India)</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Current Residential Address *</label>
                    <VoiceInputWrapper
                      value={form.current_address || ''}
                      onChange={(val) => setForm((prev: any) => ({ ...prev, current_address: val }))}
                    >
                      <input
                        type="text"
                        value={form.current_address || ''}
                        onChange={(e) => setForm({ ...form, current_address: e.target.value })}
                        placeholder="Flat/House No., Street, Landmark"
                        className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </VoiceInputWrapper>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Permanent Address</label>
                    <VoiceInputWrapper
                      value={form.permanent_address || ''}
                      onChange={(val) => setForm((prev: any) => ({ ...prev, permanent_address: val }))}
                    >
                      <input
                        type="text"
                        value={form.permanent_address || ''}
                        onChange={(e) => setForm({ ...form, permanent_address: e.target.value })}
                        placeholder="Same as current or hometown address"
                        className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </VoiceInputWrapper>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Locality / Area</label>
                    <VoiceInputWrapper
                      value={form.locality || ''}
                      onChange={(val) => setForm((prev: any) => ({ ...prev, locality: val }))}
                    >
                      <input
                        type="text"
                        value={form.locality || ''}
                        onChange={(e) => setForm({ ...form, locality: e.target.value })}
                        placeholder="e.g., Kothrud, Indiranagar, Vashi"
                        className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </VoiceInputWrapper>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">City *</label>
                    <VoiceInputWrapper
                      value={form.city || ''}
                      onChange={(val) => setForm((prev: any) => ({ ...prev, city: val }))}
                    >
                      <input
                        type="text"
                        value={form.city || ''}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        placeholder="e.g., Pune, Mumbai, Bengaluru"
                        className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </VoiceInputWrapper>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">State *</label>
                    <select
                      value={form.state || 'Maharashtra'}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                      className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      {(meta?.states || ['Maharashtra', 'Karnataka', 'Delhi NCR', 'Gujarat']).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">PIN Code</label>
                    <input
                      type="text"
                      maxLength={6}
                      value={form.pincode || ''}
                      onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                      placeholder="411005"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <label className="mb-2 block text-sm font-semibold text-[#172B4D]">Languages Spoken</label>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGES_LIST.map((lang) => {
                    const active = (form.languages || []).includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleArrayValue('languages', lang)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#145DA0] bg-[#E8F4FB] text-[#145DA0]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: NURSING CREDENTIALS */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#172B4D]">Nursing Credentials & Experience</h2>
                  <p className="text-xs text-[#4A5D75]">
                    Council registration details are optional (good to have).
                  </p>
                </div>
                {isLocked && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                    <Lock className="h-3.5 w-3.5" /> Locked during review
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Nursing Qualification *</label>
                  <select
                    disabled={isLocked}
                    value={form.qualification || ''}
                    onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-100"
                  >
                    <option value="">Select qualification</option>
                    <option value="B.Sc. Nursing">B.Sc. Nursing</option>
                    <option value="Post-Basic B.Sc. Nursing">Post-Basic B.Sc. Nursing</option>
                    <option value="M.Sc. Nursing">M.Sc. Nursing</option>
                    <option value="GNM (General Nursing & Midwifery)">GNM (General Nursing & Midwifery)</option>
                    <option value="ANM (Auxiliary Nurse Midwife)">ANM (Auxiliary Nurse Midwife)</option>
                    <option value="Trained Home Caregiver / Attendant">Trained Home Caregiver / Attendant</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">College / Institute (Optional)</label>
                  <VoiceInputWrapper
                    value={form.institution || ''}
                    onChange={(val) => setForm((prev: any) => ({ ...prev, institution: val }))}
                    disabled={isLocked}
                  >
                    <input
                      type="text"
                      disabled={isLocked}
                      value={form.institution || ''}
                      onChange={(e) => setForm({ ...form, institution: e.target.value })}
                      placeholder="Institution name & city"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-100"
                    />
                  </VoiceInputWrapper>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Issuing Authority / Nursing Council (Good to have)</label>
                  <VoiceInputWrapper
                    value={form.council_name || ''}
                    onChange={(val) => setForm((prev: any) => ({ ...prev, council_name: val }))}
                    disabled={isLocked}
                  >
                    <input
                      type="text"
                      disabled={isLocked}
                      value={form.council_name || ''}
                      onChange={(e) => setForm({ ...form, council_name: e.target.value })}
                      placeholder="e.g., Maharashtra Nursing Council / INC"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-100"
                    />
                  </VoiceInputWrapper>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Registration Number (Good to have)</label>
                  <VoiceInputWrapper
                    value={form.registration_number || ''}
                    onChange={(val) => setForm((prev: any) => ({ ...prev, registration_number: val }))}
                    disabled={isLocked}
                  >
                    <input
                      type="text"
                      disabled={isLocked}
                      value={form.registration_number || ''}
                      onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                      placeholder="Optional registration number"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm disabled:bg-slate-100"
                    />
                  </VoiceInputWrapper>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Registration Valid Until</label>
                  <input
                    type="date"
                    disabled={isLocked}
                    value={form.registration_expiry || ''}
                    onChange={(e) => setForm({ ...form, registration_expiry: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Qualification Year</label>
                  <input
                    type="text"
                    disabled={isLocked}
                    maxLength={4}
                    value={form.graduation_year || ''}
                    onChange={(e) => setForm({ ...form, graduation_year: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                    placeholder="2019"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Total Clinical Experience (Years)</label>
                  <input
                    type="number"
                    min={0}
                    max={45}
                    step={0.5}
                    value={form.experience_years ?? 0}
                    onChange={(e) => setForm({ ...form, experience_years: Number(e.target.value) })}
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Current / Last Hospital or Employer</label>
                  <VoiceInputWrapper
                    value={form.current_employer || ''}
                    onChange={(val) => setForm((prev: any) => ({ ...prev, current_employer: val }))}
                  >
                    <input
                      type="text"
                      value={form.current_employer || ''}
                      onChange={(e) => setForm({ ...form, current_employer: e.target.value })}
                      placeholder="Hospital, clinic, or home-care agency"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </VoiceInputWrapper>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Previous Employment History</label>
                  <VoiceInputWrapper
                    value={form.previous_employment || ''}
                    onChange={(val) => setForm((prev: any) => ({ ...prev, previous_employment: val }))}
                  >
                    <input
                      type="text"
                      value={form.previous_employment || ''}
                      onChange={(e) => setForm({ ...form, previous_employment: e.target.value })}
                      placeholder="e.g., Ruby Hall Clinic ICU (2020–2023), Sahyadri Hospital Geriatric Ward (2018–2020)"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </VoiceInputWrapper>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Clinical Experience Summary</label>
                  <VoiceInputWrapper
                    value={form.clinical_summary || ''}
                    onChange={(val) => setForm((prev: any) => ({ ...prev, clinical_summary: val }))}
                    align="top"
                    showLabels
                  >
                    <textarea
                      rows={3}
                      value={form.clinical_summary || ''}
                      onChange={(e) => setForm({ ...form, clinical_summary: e.target.value })}
                      placeholder="Briefly describe your ward, geriatric, post-surgical, or home-care nursing experience..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                    />
                  </VoiceInputWrapper>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: SKILLS & SERVICES */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">Structured Clinical Skills & Specialties (18 Care Areas)</h2>
                <p className="text-xs text-[#4A5D75]">
                  Select only skills you are trained to perform safely. Selecting a skill records your <strong>self-declared experience</strong> and does not automatically confirm clinical competency — Maruti Dreamkits Clinical Reviewers assess each skill independently.
                </p>
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {(meta?.skills || []).map((skill) => {
                  const chosen = (form.skills || []).find((s: any) => s.id === skill.id);
                  return (
                    <div key={skill.id} className="p-4 space-y-3">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#172B4D]">{skill.label}</span>
                            {skill.highRisk && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">
                                Higher-Risk Procedure
                              </span>
                            )}
                            {chosen && (
                              <StatusBadge status={chosen.assessment_status || 'Self-Declared'} />
                            )}
                          </div>
                          <p className="text-xs text-slate-500">{skill.category}</p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {(['Basic', 'Intermediate', 'Advanced'] as const).map((lvl) => {
                            const isSelected = chosen?.level === lvl;
                            return (
                              <button
                                key={lvl}
                                type="button"
                                onClick={() => setSkillLevel(skill.id, isSelected ? null : lvl)}
                                className={`h-8 rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                                  isSelected
                                    ? 'border-[#145DA0] bg-[#145DA0] text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {lvl}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {chosen && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                Experience Duration
                              </label>
                              <VoiceInputWrapper
                                value={chosen.experience_duration || ''}
                                onChange={(val) => updateSkillDetail(skill.id, 'experience_duration', val)}
                              >
                                <input
                                  type="text"
                                  value={chosen.experience_duration || ''}
                                  onChange={(e) => updateSkillDetail(skill.id, 'experience_duration', e.target.value)}
                                  placeholder="e.g., 2 years / 6 months"
                                  className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
                                />
                              </VoiceInputWrapper>
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                Relevant Cases Handled
                              </label>
                              <VoiceInputWrapper
                                value={chosen.cases_handled || ''}
                                onChange={(val) => updateSkillDetail(skill.id, 'cases_handled', val)}
                              >
                                <input
                                  type="text"
                                  value={chosen.cases_handled || ''}
                                  onChange={(e) => updateSkillDetail(skill.id, 'cases_handled', e.target.value)}
                                  placeholder="e.g., 15+ post-op home patients"
                                  className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
                                />
                              </VoiceInputWrapper>
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                Supporting Evidence / Training Note
                              </label>
                              <VoiceInputWrapper
                                value={chosen.supporting_evidence || ''}
                                onChange={(val) => updateSkillDetail(skill.id, 'supporting_evidence', val)}
                              >
                                <input
                                  type="text"
                                  value={chosen.supporting_evidence || ''}
                                  onChange={(e) => updateSkillDetail(skill.id, 'supporting_evidence', e.target.value)}
                                  placeholder="e.g., ICU ward training / cert"
                                  className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
                                />
                              </VoiceInputWrapper>
                            </div>
                          </div>
                          {chosen.reviewer_remarks && (
                            <p className="rounded border border-blue-200 bg-blue-50/60 px-2.5 py-1.5 text-xs text-[#145DA0]">
                              <strong>Clinical Reviewer Remarks:</strong> {chosen.reviewer_remarks}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {selectedHighRiskSkills.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <div className="flex items-start gap-2.5 text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="space-y-2 text-sm">
                      <p className="font-semibold">Higher-Risk Clinical Skill Verification Notice</p>
                      <p className="text-xs leading-relaxed">
                        You selected {selectedHighRiskSkills.length} higher-risk procedure(s). Maruti Dreamkits Admin will verify your nursing qualification and experience before approving advanced procedures for home care.
                      </p>
                      <label className="flex items-center gap-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={Boolean(form.high_risk_acknowledged)}
                          onChange={(e) => setForm({ ...form, high_risk_acknowledged: e.target.checked })}
                          className="h-4 w-4 rounded border-amber-400 text-[#145DA0]"
                        />
                        I confirm I hold documented clinical training for the higher-risk skills selected above.
                      </label>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#172B4D]">Preferred Home-Care Service Lines</label>
                <div className="flex flex-wrap gap-2">
                  {SERVICE_CATEGORIES.map((svc) => {
                    const active = (form.preferred_services || []).includes(svc);
                    return (
                      <button
                        key={svc}
                        type="button"
                        onClick={() => toggleArrayValue('preferred_services', svc)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                          active
                            ? 'border-[#1BA39C] bg-[#E8F7F6] text-[#116E69]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {svc}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: AVAILABILITY & GOOGLE MAPS RADIUS */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">Work Preferences & Service Area</h2>
                <p className="text-xs text-[#4A5D75]">
                  Configure your preferred duty format, shifts, working days, expected compensation, and travel zone on Google Maps.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Care Mode (Visiting / Live-in)</label>
                  <select
                    value={form.care_engagement_mode || 'Both'}
                    onChange={(e) => setForm({ ...form, care_engagement_mode: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="Visiting">Visiting Only</option>
                    <option value="Live-in">Live-in Only</option>
                    <option value="Both">Both Visiting & Live-in</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Full-time / Part-time</label>
                  <select
                    value={form.availability_type || 'Full-time'}
                    onChange={(e) => setForm({ ...form, availability_type: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="On-call / Visits">On-call / Short Visits</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Assignment Duration</label>
                  <select
                    value={form.duty_duration_preference || 'Both'}
                    onChange={(e) => setForm({ ...form, duty_duration_preference: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="Short-term">Short-term (Days / Weeks)</option>
                    <option value="Long-term">Long-term (Months / Yearly)</option>
                    <option value="Both">Both Short-term & Long-term</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Travel Radius</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[5, 10, 20, 30].map((km) => (
                      <button
                        key={km}
                        type="button"
                        onClick={() => setForm({ ...form, travel_radius_km: km })}
                        className={`h-11 rounded-lg border font-mono text-xs font-bold ${
                          Number(form.travel_radius_km) === km
                            ? 'border-[#145DA0] bg-[#145DA0] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {km}km
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Earliest Availability</label>
                  <input
                    type="date"
                    value={form.available_from || ''}
                    onChange={(e) => setForm({ ...form, available_from: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">Expected Daily (₹)</label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={form.expected_compensation_daily}
                      onChange={(e) => setForm({ ...form, expected_compensation_daily: e.target.value })}
                      placeholder="e.g., 1500"
                      className="h-11 w-full rounded-lg border border-slate-300 px-2.5 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]">Expected Monthly (₹)</label>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      value={form.expected_compensation_monthly}
                      onChange={(e) => setForm({ ...form, expected_compensation_monthly: e.target.value })}
                      placeholder="e.g., 32000"
                      className="h-11 w-full rounded-lg border border-slate-300 px-2.5 font-mono text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#172B4D]">Preferred Shifts *</label>
                <div className="flex flex-wrap gap-2">
                  {SHIFT_OPTIONS.map((sh) => {
                    const active = (form.shift_preferences || []).includes(sh);
                    return (
                      <button
                        key={sh}
                        type="button"
                        onClick={() => toggleArrayValue('shift_preferences', sh)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                          active
                            ? 'border-[#145DA0] bg-[#E8F4FB] text-[#145DA0]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {sh}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#172B4D]">Preferred Working Days</label>
                <div className="flex flex-wrap gap-2">
                  {(meta?.workingDays || WORKING_DAYS_DEFAULT).map((day) => {
                    const active = (form.preferred_working_days || []).includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleArrayValue('preferred_working_days', day)}
                        className={`h-9 min-w-[48px] rounded-lg border px-3 text-xs font-semibold ${
                          active
                            ? 'border-[#1BA39C] bg-[#E8F7F6] text-[#116E69]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#172B4D]">
                  Preferred Service Centre & Travel Zone
                </label>
                <ServiceAreaMap
                  lat={form.lat}
                  lng={form.lng}
                  radiusKm={Number(form.travel_radius_km || 10)}
                  initialQuery={[form.locality, form.city, form.state].filter(Boolean).join(', ')}
                  onSelectLocation={handleLocationSelected}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Preferred Neighbourhoods / Notes</label>
                <VoiceInputWrapper
                  value={form.service_area_notes || ''}
                  onChange={(val) => setForm((prev: any) => ({ ...prev, service_area_notes: val }))}
                >
                  <input
                    type="text"
                    value={form.service_area_notes || ''}
                    onChange={(e) => setForm({ ...form, service_area_notes: e.target.value })}
                    placeholder="e.g., Kothrud, Shivajinagar, Deccan, Aundh"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </VoiceInputWrapper>
              </div>
            </div>
          )}

          {/* STEP 5: REFERENCES & DECLARATIONS */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">Professional References (at least 1 required)</h2>
                <p className="text-xs text-[#4A5D75]">
                  Provide contact details of a Nursing Superintendent, Ward In-Charge, or Treating Doctor who can confirm your clinical conduct.
                </p>
              </div>

              {references.length > 0 && (
                <div className="space-y-2.5">
                  {references.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#172B4D]">
                          {r.ref_name} <span className="font-normal text-slate-500">• {r.designation}</span>
                        </p>
                        <p className="text-xs text-[#4A5D75]">
                          {r.organization} • {r.relationship} • <span className="font-mono">{r.phone}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteReference(r.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label="Remove reference"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
                <VoiceInputWrapper
                  value={newRef.ref_name}
                  onChange={(val) => setNewRef((prev) => ({ ...prev, ref_name: val }))}
                >
                  <input
                    type="text"
                    value={newRef.ref_name}
                    onChange={(e) => setNewRef({ ...newRef, ref_name: e.target.value })}
                    placeholder="Reference Full Name *"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </VoiceInputWrapper>
                <VoiceInputWrapper
                  value={newRef.designation}
                  onChange={(val) => setNewRef((prev) => ({ ...prev, designation: val }))}
                >
                  <input
                    type="text"
                    value={newRef.designation}
                    onChange={(e) => setNewRef({ ...newRef, designation: e.target.value })}
                    placeholder="Designation (e.g., Nursing Superintendent)"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </VoiceInputWrapper>
                <VoiceInputWrapper
                  value={newRef.organization}
                  onChange={(val) => setNewRef((prev) => ({ ...prev, organization: val }))}
                >
                  <input
                    type="text"
                    value={newRef.organization}
                    onChange={(e) => setNewRef({ ...newRef, organization: e.target.value })}
                    placeholder="Hospital / Clinic Name *"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </VoiceInputWrapper>
                <input
                  type="tel"
                  value={newRef.phone}
                  onChange={(e) => setNewRef({ ...newRef, phone: e.target.value })}
                  placeholder="Phone Number *"
                  className="h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleAddReference()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#145DA0] bg-white px-3.5 text-xs font-semibold text-[#145DA0] hover:bg-[#E8F4FB]"
                  >
                    <Plus className="h-4 w-4" /> Add Professional Reference
                  </button>
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-5">
                <h3 className="text-sm font-bold text-[#172B4D]">Health, Safety & Professional Conduct Declarations *</h3>
                <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3.5 text-sm text-[#172B4D]">
                  <input
                    type="checkbox"
                    checked={Boolean(form.health_declaration)}
                    onChange={(e) => setForm({ ...form, health_declaration: e.target.checked })}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                  />
                  <span>
                    I declare that I am physically and medically fit to deliver safe bedside home nursing care and will follow strict hand-hygiene, PPE, and infection-control protocols.
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3.5 text-sm text-[#172B4D]">
                  <input
                    type="checkbox"
                    checked={Boolean(form.conduct_declaration)}
                    onChange={(e) => setForm({ ...form, conduct_declaration: e.target.checked })}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-[#145DA0]"
                  />
                  <span>
                    I agree to uphold patient dignity, strict medical confidentiality, punctual shift handovers, and to never perform procedures beyond my verified nursing scope.
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* Bottom Wizard Footer */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4EAE5] pt-5">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="h-10 rounded-lg border border-[#D4E2D7] bg-white px-4 text-sm font-semibold text-[#29332D] hover:bg-[#F8F7F1] disabled:opacity-40"
            >
              Previous Step
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {step < 5 ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave(step + 1)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#214C38] px-5 text-sm font-semibold text-white hover:bg-[#193B2B]"
                >
                  Save & Continue <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#214C38] px-5 text-sm font-semibold text-white hover:bg-[#193B2B]"
                  >
                    <Check className="h-4 w-4" /> Save Complete Profile
                  </button>
                  <Link
                    href="/nurse/documents"
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#214C38] bg-[#E4F1E7] px-5 text-sm font-semibold text-[#214C38] hover:bg-[#D5E9D9]"
                  >
                    Next: Upload Documents <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </SurfaceCard>
      </div>

      {/* Professional Profile Preview & Readiness Indicator ModalSheet */}
      <ModalSheet
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Professional Nurse Profile Preview"
        subtitle="How Maruti Dreamkits Admin & Care Coordinators review your profile readiness."
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center gap-3.5 rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3.5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D4E2D7] bg-white">
              {photoPreviewUrl ? (
                <img src={photoPreviewUrl} alt="Nurse preview" className="h-full w-full object-cover" />
              ) : (
                <UserRound className="h-7 w-7 text-[#8EAA91]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-base font-bold text-[#29332D]">{form.full_name || user?.full_name || 'Nurse'}</h4>
                <StatusBadge status={form.application_status || 'Draft'} />
              </div>
              <p className="mt-0.5 font-semibold text-[#214C38]">
                {form.qualification || 'Qualification not selected'} • {form.experience_years ?? 0} yr(s) experience
              </p>
              <p className="mt-0.5 text-[#5A6C62]">
                {[form.locality, form.city, form.state].filter(Boolean).join(', ') || 'Location not set'} • Travel radius:{' '}
                {form.travel_radius_km || 10} km
              </p>
            </div>
          </div>

          {/* Profile Readiness Indicator */}
          <div className="rounded-xl border border-[#DCE8DF] bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-[#29332D]">Profile Readiness Indicator</strong>
              <span className="font-mono font-bold text-[#214C38]">
                {overviewMeta.completion?.percent ?? 0}% Filled
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[
                { label: 'Personal & Address', ok: Boolean(form.full_name && form.dob && form.current_address && form.city) },
                { label: 'Qualification', ok: Boolean(form.qualification) },
                { label: 'Skills Declared', ok: (form.skills || []).length > 0 },
                { label: 'Work Preferences', ok: (form.shift_preferences || []).length > 0 },
                { label: 'References & Conduct', ok: references.length > 0 && form.health_declaration && form.conduct_declaration },
                { label: 'Police Check', ok: overviewMeta.policeStatus !== 'Not Started' },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    item.ok
                      ? 'border-[#C5DEC9] bg-[#E4F1E7] text-[#214C38]'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  {item.ok ? '✓ ' : '! '}
                  {item.label}
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[#5A6C62]">
              Note: Profile completeness reflects form data only. Clinical skill verification and Admin approval are evaluated separately.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#DCE8DF] bg-[#F8F7F1] p-3.5">
            <div>
              <p className="text-[#5A6C62]">Preferred Duty Modes</p>
              <p className="mt-0.5 font-semibold text-[#29332D]">
                {form.care_engagement_mode || 'Both'} • {form.availability_type || 'Full-time'}
              </p>
            </div>
            <div>
              <p className="text-[#5A6C62]">Verified Badge</p>
              <div className="mt-0.5">
                <StatusBadge status={overviewMeta.badgeStatus || 'Not Available'} />
              </div>
            </div>
            <div className="col-span-2">
              <p className="text-[#5A6C62]">Languages Spoken</p>
              <p className="mt-0.5 font-semibold text-[#29332D]">
                {(form.languages || []).length > 0 ? form.languages.join(', ') : 'Not specified'}
              </p>
            </div>
            <div className="col-span-2">
              <p className="text-[#5A6C62]">Preferred Shifts</p>
              <p className="mt-0.5 font-semibold text-[#29332D]">
                {(form.shift_preferences || []).length > 0 ? form.shift_preferences.join(', ') : 'Not specified'}
              </p>
            </div>
          </div>

          <div>
            <p className="mb-1.5 font-bold text-[#29332D]">Selected Clinical Skills ({(form.skills || []).length})</p>
            {(form.skills || []).length === 0 ? (
              <p className="text-[#5A6C62]">No skills selected yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {(form.skills || []).map((sk: any) => {
                  const label = meta?.skills.find((m) => m.id === sk.id)?.label || sk.id;
                  return (
                    <span
                      key={sk.id}
                      className="rounded-md border border-[#D4E2D7] bg-white px-2 py-1 text-[11px] font-medium text-[#29332D]"
                    >
                      {label} ({sk.level}) • <span className="text-[#214C38]">{sk.assessment_status || 'Self-Declared'}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="h-10 rounded-xl border border-[#D4E2D7] bg-white px-4 text-xs font-semibold text-[#29332D]"
            >
              Close Preview
            </button>
            <Link
              href="/nurse/review-submit"
              onClick={() => setPreviewOpen(false)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#214C38] px-4 text-xs font-semibold text-white"
            >
              Go to Review & Submit <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </ModalSheet>
    </WorkspaceShell>
  );
}
