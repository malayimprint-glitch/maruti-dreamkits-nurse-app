import { useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
  UserRound,
} from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/PortalShell';
import { InlineNotice, SectionHeader, SurfaceCard } from '@/components/ui-kit';
import { ServiceAreaMap, type SelectedLocation } from '@/components/maps/ServiceAreaMap';
import { apiRequest, fetchAuthorizedBlobUrl } from '@/lib/api';
import { useAuth } from '@/context/auth-context';

const STEPS = [
  { id: 1, label: 'Personal & Address' },
  { id: 2, label: 'Nursing Credentials' },
  { id: 3, label: 'Skills & Services' },
  { id: 4, label: 'Availability & Area' },
  { id: 5, label: 'References & Conduct' },
];

const LANGUAGES_LIST = ['English', 'Hindi', 'Marathi', 'Gujarati', 'Kannada', 'Tamil', 'Telugu', 'Malayalam', 'Bengali', 'Punjabi', 'Urdu'];
const SHIFT_OPTIONS = ['Day Shift (8h)', '12-Hour Day', '12-Hour Night', '24-Hour Live-in', 'Short Home Visits (2–4h)'];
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
    dob: '',
    gender: 'Female',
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
    clinical_summary: '',
    skills: [] as { id: string; level: string }[],
    preferred_services: [] as string[],
    high_risk_acknowledged: false,
    availability_type: 'Full-time',
    shift_preferences: ['Day Shift (8h)'],
    travel_radius_km: 10,
    service_area_notes: '',
    available_from: '',
    health_declaration: false,
    conduct_declaration: false,
    credentials_locked: 0,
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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/nurse/overview');
      setForm({
        ...res.profile,
        languages: res.profile.languages || [],
        skills: res.profile.skills || [],
        preferred_services: res.profile.preferred_services || [],
        shift_preferences: res.profile.shift_preferences || [],
        high_risk_acknowledged: Boolean(res.profile.high_risk_acknowledged),
        health_declaration: Boolean(res.profile.health_declaration),
        conduct_declaration: Boolean(res.profile.conduct_declaration),
      });
      setReferences(res.references || []);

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

  const isLocked = form.credentials_locked === 1 && form.application_status !== 'Correction Required';

  const handleSave = async (nextStep?: number) => {
    setSaving(true);
    setMessage(null);
    try {
      await apiRequest('/api/nurse/profile', {
        method: 'PUT',
        body: form,
      });
      setMessage({ tone: 'success', text: 'Profile draft saved.' });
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

  const toggleArrayValue = (field: 'languages' | 'preferred_services' | 'shift_preferences', value: string) => {
    setForm((prev: any) => {
      const curr: string[] = prev[field] || [];
      const next = curr.includes(value) ? curr.filter((v) => v !== value) : [...curr, value];
      return { ...prev, [field]: next };
    });
  };

  const setSkillLevel = (skillId: string, level: string | null) => {
    setForm((prev: any) => {
      const curr: { id: string; level: string }[] = prev.skills || [];
      if (!level) {
        return { ...prev, skills: curr.filter((s) => s.id !== skillId) };
      }
      const exists = curr.some((s) => s.id === skillId);
      const next = exists ? curr.map((s) => (s.id === skillId ? { ...s, level } : s)) : [...curr, { id: skillId, level }];
      return { ...prev, skills: next };
    });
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
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#145DA0] px-4 text-sm font-semibold text-white hover:bg-[#0F487D] disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Draft
            </button>
          }
        />

        {isLocked && (
          <InlineNotice tone="info" title="Core Credentials Locked">
            Because your application is <strong>{form.application_status}</strong>, qualification and Nursing Council registration fields are read-only until Admin requests a correction. You may still update availability, travel radius, and contact details.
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
              className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                step === s.id
                  ? 'border-[#145DA0] bg-[#E8F4FB] text-[#145DA0]'
                  : 'border-slate-200 bg-white text-[#4A5D75] hover:bg-slate-50'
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
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Emergency Contact Name</label>
                  <input
                    type="text"
                    value={form.emergency_contact_name || ''}
                    onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })}
                    placeholder="Family member or spouse name"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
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
                    <input
                      type="text"
                      value={form.current_address || ''}
                      onChange={(e) => setForm({ ...form, current_address: e.target.value })}
                      placeholder="Flat/House No., Street, Landmark"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Permanent Address</label>
                    <input
                      type="text"
                      value={form.permanent_address || ''}
                      onChange={(e) => setForm({ ...form, permanent_address: e.target.value })}
                      placeholder="Same as current or hometown address"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Locality / Area</label>
                    <input
                      type="text"
                      value={form.locality || ''}
                      onChange={(e) => setForm({ ...form, locality: e.target.value })}
                      placeholder="e.g., Kothrud, Indiranagar, Vashi"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">City *</label>
                    <input
                      type="text"
                      value={form.city || ''}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="e.g., Pune, Mumbai, Bengaluru"
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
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
                  <input
                    type="text"
                    disabled={isLocked}
                    value={form.institution || ''}
                    onChange={(e) => setForm({ ...form, institution: e.target.value })}
                    placeholder="Institution name & city"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Nursing Council Name (Good to have)</label>
                  <input
                    type="text"
                    disabled={isLocked}
                    value={form.council_name || ''}
                    onChange={(e) => setForm({ ...form, council_name: e.target.value })}
                    placeholder="e.g., Maharashtra Nursing Council"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Registration Number (Good to have)</label>
                  <input
                    type="text"
                    disabled={isLocked}
                    value={form.registration_number || ''}
                    onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                    placeholder="Optional registration number"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm disabled:bg-slate-100"
                  />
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
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Graduation Year</label>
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
                  <input
                    type="text"
                    value={form.current_employer || ''}
                    onChange={(e) => setForm({ ...form, current_employer: e.target.value })}
                    placeholder="Hospital, clinic, or home-care agency"
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Clinical Experience Summary</label>
                  <textarea
                    rows={3}
                    value={form.clinical_summary || ''}
                    onChange={(e) => setForm({ ...form, clinical_summary: e.target.value })}
                    placeholder="Briefly describe your ward, geriatric, post-surgical, or home-care nursing experience..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: SKILLS & SERVICES */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">Structured Clinical Skills & Proficiency</h2>
                <p className="text-xs text-[#4A5D75]">
                  Select only skills you are trained and authorised to perform safely in home settings.
                </p>
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {(meta?.skills || []).map((skill) => {
                  const chosen = (form.skills || []).find((s: any) => s.id === skill.id);
                  return (
                    <div key={skill.id} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#172B4D]">{skill.label}</span>
                          {skill.highRisk && (
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">
                              Higher-Risk Procedure
                            </span>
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
                <h2 className="text-base font-bold text-[#172B4D]">Availability & Google Maps Service Radius</h2>
                <p className="text-xs text-[#4A5D75]">
                  Search your Indian locality and set how far you are willing to travel for home-care duties.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Engagement Type</label>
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
                  <label className="mb-1.5 block text-sm font-semibold text-[#172B4D]">Available From</label>
                  <input
                    type="date"
                    value={form.available_from || ''}
                    onChange={(e) => setForm({ ...form, available_from: e.target.value })}
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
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
                <input
                  type="text"
                  value={form.service_area_notes || ''}
                  onChange={(e) => setForm({ ...form, service_area_notes: e.target.value })}
                  placeholder="e.g., Kothrud, Shivajinagar, Deccan, Aundh"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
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
                <input
                  type="text"
                  value={newRef.ref_name}
                  onChange={(e) => setNewRef({ ...newRef, ref_name: e.target.value })}
                  placeholder="Reference Full Name *"
                  className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
                />
                <input
                  type="text"
                  value={newRef.designation}
                  onChange={(e) => setNewRef({ ...newRef, designation: e.target.value })}
                  placeholder="Designation (e.g., Nursing Superintendent)"
                  className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
                />
                <input
                  type="text"
                  value={newRef.organization}
                  onChange={(e) => setNewRef({ ...newRef, organization: e.target.value })}
                  placeholder="Hospital / Clinic Name *"
                  className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
                />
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
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Previous Step
            </button>

            <div className="flex items-center gap-3">
              {step < 5 ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave(step + 1)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D]"
                >
                  Save & Continue <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-4 w-4" /> Save Complete Profile
                  </button>
                  <Link
                    href="/nurse/documents"
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#145DA0] px-5 text-sm font-semibold text-white hover:bg-[#0F487D]"
                  >
                    Next: Upload Documents <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </SurfaceCard>
      </div>
    </WorkspaceShell>
  );
}
